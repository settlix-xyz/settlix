// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Arbitrum Nitro precompile at 0x64. On Robinhood Chain `block.number` is the parent-chain (Ethereum) block number the
///      sequencer last saw, and arbBlockNumber() is the Robinhood Chain block number.
interface IArbSysLike {
    function arbBlockNumber() external view returns (uint256);
}

/// @title SettlixBeacon
/// @notice An append-only record, kept on Robinhood Chain, of which Robinhood Chain blocks have been posted to Ethereum in a
///         sequencer batch, and how far Ethereum has finalized. One publisher key (fixed at deploy, no admin, no upgrade)
///         writes batch checkpoints read from Ethereum; anyone can then record the stage of any Robinhood Chain block.
/// @dev    What the contract can and cannot check:
///         - It cannot read Ethereum. Each checkpoint (batch number, last Robinhood Chain block in it, Ethereum block and
///           transaction hash of the batch) is the publisher's statement. Anyone can check it on Ethereum: the transaction
///           emits SequencerBatchDelivered(batch, ...) from the rollup's SequencerInbox.
///         - It does check what the chain itself can see: a checkpoint never names a Robinhood Chain block that does not
///           exist yet, never names an Ethereum block newer than the one the sequencer has seen, and checkpoints only move
///           forward (batch, last block and Ethereum block never go back). Finality only moves forward too.
///         - A record for a block is derived from the checkpoints alone (the first checkpoint whose range reaches the block),
///           so the caller cannot choose what gets written: a wrong hint reverts, and the covering checkpoint of a block
///           never changes once it exists, because the list is append-only.
///         - Records only move up (Posted -> Final). There is no time window: a Posted record can never block the later Final
///           record of the same block, and nobody can record a stage the checkpoints do not support.
contract SettlixBeacon {
    // ---------------------------------------------------------------- constants and immutables

    /// @notice Arbitrum Nitro ArbSys precompile.
    address public constant ARBSYS = 0x0000000000000000000000000000000000000064;
    /// @notice Largest batch-number jump one checkpoint may make. Bounds the damage a misused publisher key could do in one
    ///         call (it cannot push the batch counter to an absurd value that would freeze the beacon).
    uint64 public constant MAX_BATCH_GAP = 5_000;
    /// @notice Largest number of checkpoints in one sync call (keeps a call well inside the block gas limit).
    uint256 public constant MAX_SYNC = 64;
    /// @notice Largest number of blocks in one recordMany call.
    uint256 public constant MAX_RECORD_MANY = 64;

    /// @notice The only address that may write checkpoints and finality. Set at deploy, cannot be changed.
    address public immutable publisher;
    /// @notice The rollup's SequencerInbox on Ethereum (reference for anyone checking a checkpoint; not called).
    address public immutable sequencerInbox;
    /// @notice The rollup contract on Ethereum (reference; its chainId() answers 4663).
    address public immutable rollup;
    /// @notice Parent chain id (Ethereum mainnet = 1).
    uint64 public immutable parentChainId;

    // ---------------------------------------------------------------- types

    enum Stage {
        None,
        Posted,
        Final
    }

    /// @dev One storage slot for the four numbers, one for the hash.
    struct Checkpoint {
        uint64 batch; // sequencer batch number (SequencerBatchDelivered.batchSequenceNumber)
        uint64 rhBlockUpTo; // last Robinhood Chain block contained in this batch
        uint64 parentBlock; // Ethereum block that contains the batch transaction
        uint64 postedAt; // Robinhood Chain timestamp of this checkpoint
        bytes32 parentTxHash; // Ethereum transaction hash of the batch
    }

    struct Record {
        Stage stage;
        uint32 index; // checkpoint index that covers the block
        uint64 at; // timestamp of the latest record
    }

    struct CheckpointInput {
        uint64 batch;
        uint64 rhBlockUpTo;
        uint64 parentBlock;
        bytes32 parentTxHash;
    }

    // ---------------------------------------------------------------- storage

    Checkpoint[] internal _checkpoints;

    /// @notice Highest Ethereum block the publisher has reported as finalized (Ethereum's "finalized" tag).
    uint64 public finalizedParentBlock;
    /// @notice Hash of that Ethereum block, as reported (anyone can compare it with Ethereum).
    bytes32 public finalizedParentHash;
    /// @notice Robinhood Chain timestamp when finality was last moved.
    uint64 public finalizedAt;
    /// @notice Robinhood Chain timestamp of the publisher's latest write of any kind.
    uint64 public lastPublisherWrite;

    mapping(uint64 rhBlock => Record) internal _records;
    /// @notice Number of record writes (a Posted record later upgraded to Final counts twice).
    uint256 public recordWrites;

    // ---------------------------------------------------------------- events

    event CheckpointPosted(
        uint256 indexed index, uint64 indexed batch, uint64 rhBlockUpTo, uint64 parentBlock, bytes32 parentTxHash
    );
    event FinalityMoved(uint64 indexed parentBlock, bytes32 parentBlockHash);
    event BlockRecorded(
        uint64 indexed rhBlock, address indexed by, Stage stage, uint256 index, uint64 batch, uint64 parentBlock
    );

    // ---------------------------------------------------------------- errors

    error NotPublisher();
    error ZeroAddress();
    error ZeroHash();
    error BatchNotAfterLast(uint64 batch, uint64 last);
    error BatchGapTooLarge(uint64 batch, uint64 last);
    error RangeNotAfterLast(uint64 rhBlockUpTo, uint64 last);
    error BlockNotYetOnChain(uint64 rhBlock, uint256 head);
    error ParentBlockBeforeLast(uint64 parentBlock, uint64 last);
    error ParentBlockInFuture(uint64 parentBlock, uint256 seen);
    error FinalityNotAfterLast(uint64 parentBlock, uint64 last);
    error TooMany(uint256 n, uint256 max);
    error Empty();
    error NotPostedYet(uint64 rhBlock);
    error WrongHint(uint256 hint, uint256 expected);
    error NothingNew(uint64 rhBlock, Stage existing);

    // ---------------------------------------------------------------- constructor

    constructor(address publisher_, address sequencerInbox_, address rollup_, uint64 parentChainId_) {
        if (publisher_ == address(0) || sequencerInbox_ == address(0) || rollup_ == address(0)) revert ZeroAddress();
        publisher = publisher_;
        sequencerInbox = sequencerInbox_;
        rollup = rollup_;
        parentChainId = parentChainId_;
    }

    modifier onlyPublisher() {
        if (msg.sender != publisher) revert NotPublisher();
        _;
    }

    // ---------------------------------------------------------------- publisher writes

    /// @notice Append one checkpoint.
    function post(uint64 batch, uint64 rhBlockUpTo, uint64 parentBlock, bytes32 parentTxHash) external onlyPublisher {
        uint256 head = _rhHead();
        _post(CheckpointInput(batch, rhBlockUpTo, parentBlock, parentTxHash), head);
        lastPublisherWrite = uint64(block.timestamp);
    }

    /// @notice Move finality forward.
    function finalize(uint64 parentBlock, bytes32 parentBlockHash) external onlyPublisher {
        _finalize(parentBlock, parentBlockHash);
        lastPublisherWrite = uint64(block.timestamp);
    }

    /// @notice Append several checkpoints and optionally move finality, in one call. All or nothing: any invalid entry
    ///         reverts the whole call, so a half-applied list can never be left behind.
    /// @param finalBlock 0 = leave finality as it is.
    function sync(CheckpointInput[] calldata items, uint64 finalBlock, bytes32 finalHash) external onlyPublisher {
        uint256 n = items.length;
        if (n > MAX_SYNC) revert TooMany(n, MAX_SYNC);
        if (n == 0 && finalBlock == 0) revert Empty();
        if (n > 0) {
            uint256 head = _rhHead();
            for (uint256 i; i < n; ++i) {
                _post(items[i], head);
            }
        }
        if (finalBlock != 0) _finalize(finalBlock, finalHash);
        lastPublisherWrite = uint64(block.timestamp);
    }

    function _post(CheckpointInput memory c, uint256 rhHead) internal {
        if (c.parentTxHash == bytes32(0)) revert ZeroHash();
        // block.number on Robinhood Chain = the Ethereum block the sequencer has seen. A batch cannot sit in a later block.
        if (c.parentBlock > block.number) revert ParentBlockInFuture(c.parentBlock, block.number);
        // The batch must cover blocks that already exist on Robinhood Chain.
        if (c.rhBlockUpTo >= rhHead) revert BlockNotYetOnChain(c.rhBlockUpTo, rhHead);
        uint256 n = _checkpoints.length;
        if (n > 0) {
            Checkpoint storage last = _checkpoints[n - 1];
            if (c.batch <= last.batch) revert BatchNotAfterLast(c.batch, last.batch);
            if (c.batch - last.batch > MAX_BATCH_GAP) revert BatchGapTooLarge(c.batch, last.batch);
            if (c.rhBlockUpTo <= last.rhBlockUpTo) revert RangeNotAfterLast(c.rhBlockUpTo, last.rhBlockUpTo);
            if (c.parentBlock < last.parentBlock) revert ParentBlockBeforeLast(c.parentBlock, last.parentBlock);
        }
        _checkpoints.push(
            Checkpoint({
                batch: c.batch,
                rhBlockUpTo: c.rhBlockUpTo,
                parentBlock: c.parentBlock,
                postedAt: uint64(block.timestamp),
                parentTxHash: c.parentTxHash
            })
        );
        emit CheckpointPosted(n, c.batch, c.rhBlockUpTo, c.parentBlock, c.parentTxHash);
    }

    function _finalize(uint64 parentBlock, bytes32 parentBlockHash) internal {
        if (parentBlockHash == bytes32(0)) revert ZeroHash();
        if (parentBlock <= finalizedParentBlock) revert FinalityNotAfterLast(parentBlock, finalizedParentBlock);
        if (parentBlock > block.number) revert ParentBlockInFuture(parentBlock, block.number);
        finalizedParentBlock = parentBlock;
        finalizedParentHash = parentBlockHash;
        finalizedAt = uint64(block.timestamp);
        emit FinalityMoved(parentBlock, parentBlockHash);
    }

    // ---------------------------------------------------------------- permissionless records

    /// @notice Record the current stage of a Robinhood Chain block. The covering checkpoint is found on chain (binary search).
    function record(uint64 rhBlock) external returns (Stage) {
        uint256 head = _rhHead();
        (bool found, uint256 index) = _cover(rhBlock);
        if (!found) revert NotPostedYet(rhBlock);
        return _record(rhBlock, index, head);
    }

    /// @notice Same as record, with the index of the covering checkpoint supplied to save gas. The hint is checked: it must
    ///         be exactly the first checkpoint whose range reaches the block, or the call reverts. No other index is accepted.
    function recordWithHint(uint64 rhBlock, uint256 hint) external returns (Stage) {
        uint256 head = _rhHead();
        uint256 n = _checkpoints.length;
        if (n == 0 || rhBlock > _checkpoints[n - 1].rhBlockUpTo) revert NotPostedYet(rhBlock);
        bool ok = hint < n && _checkpoints[hint].rhBlockUpTo >= rhBlock
            && (hint == 0 || _checkpoints[hint - 1].rhBlockUpTo < rhBlock);
        if (!ok) {
            (, uint256 expected) = _cover(rhBlock);
            revert WrongHint(hint, expected);
        }
        return _record(rhBlock, hint, head);
    }

    /// @notice Record several blocks. Blocks with nothing new to record (not posted yet, or already at their best stage)
    ///         are skipped, never reverted, so one such block cannot make a whole list fail. Returns the stage written for each
    ///         block (None = skipped).
    function recordMany(uint64[] calldata rhBlocks) external returns (Stage[] memory written) {
        uint256 n = rhBlocks.length;
        if (n == 0) revert Empty();
        if (n > MAX_RECORD_MANY) revert TooMany(n, MAX_RECORD_MANY);
        uint256 head = _rhHead();
        written = new Stage[](n);
        for (uint256 i; i < n; ++i) {
            uint64 b = rhBlocks[i];
            (bool found, uint256 index) = _cover(b);
            if (!found || b >= head) continue;
            Stage s = _stageOf(index);
            if (uint8(s) <= uint8(_records[b].stage)) continue;
            written[i] = _write(b, index, s);
        }
    }

    function _record(uint64 rhBlock, uint256 index, uint256 rhHead) internal returns (Stage) {
        // Covering checkpoints only name existing blocks, so this holds whenever a checkpoint covers the block; kept explicit.
        if (rhBlock >= rhHead) revert BlockNotYetOnChain(rhBlock, rhHead);
        Stage s = _stageOf(index);
        Stage existing = _records[rhBlock].stage;
        if (uint8(s) <= uint8(existing)) revert NothingNew(rhBlock, existing);
        return _write(rhBlock, index, s);
    }

    function _write(uint64 rhBlock, uint256 index, Stage s) internal returns (Stage) {
        _records[rhBlock] = Record({stage: s, index: uint32(index), at: uint64(block.timestamp)});
        unchecked {
            ++recordWrites;
        }
        Checkpoint storage c = _checkpoints[index];
        emit BlockRecorded(rhBlock, msg.sender, s, index, c.batch, c.parentBlock);
        return s;
    }

    // ---------------------------------------------------------------- internal reads

    /// @dev Robinhood Chain head from ArbSys. A plain high-level call: if it fails (including for lack of gas) the whole
    ///      transaction reverts. Nothing is ever written on the assumption that a failed read means "absent".
    function _rhHead() internal view returns (uint256) {
        return IArbSysLike(ARBSYS).arbBlockNumber();
    }

    function _stageOf(uint256 index) internal view returns (Stage) {
        return _checkpoints[index].parentBlock <= finalizedParentBlock ? Stage.Final : Stage.Posted;
    }

    /// @dev First checkpoint with rhBlockUpTo >= rhBlock. Checkpoint ranges strictly increase, so this is unique and, the
    ///      list being append-only, never changes once it exists.
    function _cover(uint64 rhBlock) internal view returns (bool, uint256) {
        uint256 n = _checkpoints.length;
        if (n == 0 || rhBlock > _checkpoints[n - 1].rhBlockUpTo) return (false, 0);
        uint256 lo = 0;
        uint256 hi = n - 1;
        while (lo < hi) {
            uint256 mid = (lo + hi) >> 1;
            if (_checkpoints[mid].rhBlockUpTo >= rhBlock) hi = mid;
            else lo = mid + 1;
        }
        return (true, lo);
    }

    // ---------------------------------------------------------------- views (never revert on valid input)

    function checkpointCount() external view returns (uint256) {
        return _checkpoints.length;
    }

    function checkpointAt(uint256 index) external view returns (Checkpoint memory) {
        return _checkpoints[index];
    }

    /// @notice Latest checkpoint, or an empty one (batch 0) when none exists.
    function latest() external view returns (Checkpoint memory c, uint256 count) {
        count = _checkpoints.length;
        if (count > 0) c = _checkpoints[count - 1];
    }

    /// @notice The stage the checkpoints support for a block right now, and the covering checkpoint.
    function stageOf(uint64 rhBlock) external view returns (Stage stage, bool covered, uint256 index, Checkpoint memory c) {
        (covered, index) = _cover(rhBlock);
        if (covered) {
            stage = _stageOf(index);
            c = _checkpoints[index];
        }
    }

    /// @notice What record(rhBlock) would write now, without writing (None = nothing new).
    function previewRecord(uint64 rhBlock) external view returns (Stage would, Stage existing, bool covered, uint256 index) {
        existing = _records[rhBlock].stage;
        (covered, index) = _cover(rhBlock);
        if (covered) {
            Stage s = _stageOf(index);
            if (uint8(s) > uint8(existing)) would = s;
        }
    }

    function recordOf(uint64 rhBlock) external view returns (Record memory) {
        return _records[rhBlock];
    }

    /// @notice Up to `limit` checkpoints ending at `endIndex` (inclusive), newest first.
    function recent(uint256 endIndex, uint256 limit) external view returns (Checkpoint[] memory out) {
        uint256 n = _checkpoints.length;
        if (n == 0 || limit == 0) return new Checkpoint[](0);
        if (endIndex >= n) endIndex = n - 1;
        uint256 count = endIndex + 1 < limit ? endIndex + 1 : limit;
        out = new Checkpoint[](count);
        for (uint256 i; i < count; ++i) {
            out[i] = _checkpoints[endIndex - i];
        }
    }
}
