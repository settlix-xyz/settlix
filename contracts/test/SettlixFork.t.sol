// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {SettlixBeacon} from "../src/SettlixBeacon.sol";
import {MockArbSys} from "./mocks/MockArbSys.sol";

/// Fork of Robinhood Chain mainnet (4663) with REAL batch data read on 14 Dec 2026:
///   batch 445,931: last Robinhood Chain block 137,301,636, Ethereum block 26,623,532, tx 0xa56608fd…1d5f6a6a (SequencerInbox)
///   batch 445,932: last Robinhood Chain block 137,302,579, Ethereum block 26,623,541, tx 0x4257a035…d5e1dfb3
/// Run: node scripts/rpc-relay.mjs 7281 & forge test --fork-url http://127.0.0.1:7281 --evm-version cancun --match-contract Fork
/// A local fork has no ArbSys precompile, so a stand-in answering the forked head is placed at 0x64; on a fork block.number is
/// the Robinhood Chain number (above any Ethereum number), so the "not from the future" check passes as on mainnet.
contract SettlixForkTest is Test {
    address constant INBOX = 0xBd0D173EEb87D57A09521c24388a12789F33ba96;
    address constant ROLLUP = 0x23A19d23e89166adedbDcB432518AB01e4272D94;
    SettlixBeacon beacon;
    address publisher = makeAddr("publisher");

    function setUp() public {
        if (block.chainid != 4663) return;
        vm.etch(address(0x64), address(new MockArbSys()).code);
        MockArbSys(address(0x64)).setHead(block.number);
        beacon = new SettlixBeacon(publisher, INBOX, ROLLUP, 1);
    }

    function test_fork_real_batches_and_records() public {
        if (block.chainid != 4663) return;
        vm.startPrank(publisher);
        uint256 g = gasleft();
        beacon.post(445_931, 137_301_636, 26_623_532, 0xa56608fda1b2b482bbd08a5119ff76e9687f6bdb4982ee95b4c5ca8b866f9a6a);
        emit log_named_uint("gas post (first checkpoint)", g - gasleft());
        g = gasleft();
        beacon.post(445_932, 137_302_579, 26_623_541, 0x4257a035acdddd5a466054173914e40200579df1e1d3a70b72515ff2e5d1dfb3);
        emit log_named_uint("gas post (next checkpoint)", g - gasleft());
        vm.stopPrank();

        // A block inside batch 445,932's range records batch 445,932; the block just before it records 445,931.
        SettlixBeacon.Stage s = beacon.record(137_302_000);
        assertEq(uint8(s), 1);
        (,,, SettlixBeacon.Checkpoint memory c) = beacon.stageOf(137_302_000);
        assertEq(c.batch, 445_932);
        (,,, c) = beacon.stageOf(137_301_636);
        assertEq(c.batch, 445_931);

        vm.prank(publisher);
        beacon.finalize(26_623_541, keccak256("ethereum block 26,623,541"));
        g = gasleft();
        assertEq(uint8(beacon.recordWithHint(137_302_000, 1)), 2);
        emit log_named_uint("gas recordWithHint (upgrade to Final)", g - gasleft());
        g = gasleft();
        beacon.record(137_301_000);
        emit log_named_uint("gas record (search)", g - gasleft());
    }

    function test_fork_rejects_block_beyond_head() public {
        if (block.chainid != 4663) return;
        vm.prank(publisher);
        vm.expectRevert();
        beacon.post(445_931, uint64(block.number + 10), 26_623_532, bytes32(uint256(1)));
    }
}
