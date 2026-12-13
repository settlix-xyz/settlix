// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {SettlixBase} from "./SettlixBase.sol";
import {SettlixBeacon} from "../src/SettlixBeacon.sol";
import {MockArbSys} from "./mocks/MockArbSys.sol";

contract SettlixHandler is Test {
    SettlixBeacon internal beacon;
    MockArbSys internal arb;
    address internal publisher;
    uint64 public lastBatch;
    uint64 public lastUpTo;
    uint64 public lastParent;
    mapping(uint64 => uint8) public maxStageSeen;
    uint64[] public touched;
    uint256 public writes;

    constructor(SettlixBeacon b, MockArbSys a, address p) {
        beacon = b;
        arb = a;
        publisher = p;
    }

    function touchedLength() external view returns (uint256) {
        return touched.length;
    }

    function post(uint64 dBatch, uint64 dUp, uint64 dParent) external {
        uint64 b = lastBatch + uint64(bound(dBatch, 1, 20));
        uint64 u = lastUpTo + uint64(bound(dUp, 1, 300));
        uint64 p = lastParent == 0 ? 19_000_000 : lastParent + uint64(bound(dParent, 0, 30));
        arb.setHead(u + 1 + uint64(bound(dUp, 0, 100)));
        if (p > block.number) vm.roll(p + 10);
        vm.prank(publisher);
        beacon.post(b, u, p, keccak256(abi.encode(b)));
        lastBatch = b;
        lastUpTo = u;
        lastParent = p;
    }

    function finalize(uint64 d) external {
        uint64 f = beacon.finalizedParentBlock() + uint64(bound(d, 1, 40));
        if (f < 19_000_000) f = 19_000_000;
        if (f > block.number) vm.roll(f);
        vm.prank(publisher);
        beacon.finalize(f, keccak256(abi.encode(f)));
    }

    function record(uint64 b, address who) external {
        if (lastUpTo == 0) return;
        b = uint64(bound(b, 1, lastUpTo));
        (SettlixBeacon.Stage would,,,) = beacon.previewRecord(b);
        vm.prank(who);
        if (would == SettlixBeacon.Stage.None) {
            vm.expectRevert();
            beacon.record(b);
            return;
        }
        SettlixBeacon.Stage s = beacon.record(b);
        assertGt(uint8(s), maxStageSeen[b]);
        if (maxStageSeen[b] == 0) touched.push(b);
        maxStageSeen[b] = uint8(s);
        ++writes;
    }

    function recordMany(uint64 a, uint64 c) external {
        if (lastUpTo == 0) return;
        uint64[] memory list = new uint64[](2);
        list[0] = uint64(bound(a, 1, lastUpTo + 50));
        list[1] = uint64(bound(c, 1, lastUpTo + 50));
        SettlixBeacon.Stage[] memory w = beacon.recordMany(list);
        for (uint256 i; i < 2; ++i) {
            if (w[i] == SettlixBeacon.Stage.None) continue;
            assertGt(uint8(w[i]), maxStageSeen[list[i]]);
            if (maxStageSeen[list[i]] == 0) touched.push(list[i]);
            maxStageSeen[list[i]] = uint8(w[i]);
            ++writes;
        }
    }
}

contract SettlixInvariantTest is SettlixBase {
    SettlixHandler internal handler;

    function setUp() public override {
        super.setUp();
        handler = new SettlixHandler(beacon, arb, publisher);
        targetContract(address(handler));
    }

    /// Checkpoints strictly increase in batch and range, never go back in Ethereum block.
    function invariant_checkpoints_ordered() public view {
        uint256 n = beacon.checkpointCount();
        for (uint256 i = 1; i < n; ++i) {
            SettlixBeacon.Checkpoint memory a = beacon.checkpointAt(i - 1);
            SettlixBeacon.Checkpoint memory b = beacon.checkpointAt(i);
            assertGt(b.batch, a.batch);
            assertGt(b.rhBlockUpTo, a.rhBlockUpTo);
            assertGe(b.parentBlock, a.parentBlock);
        }
    }

    /// Every record points at the first covering checkpoint and never claims more than finality supports.
    function invariant_records_match_checkpoints() public view {
        uint256 m = handler.touchedLength();
        for (uint256 i; i < m; ++i) {
            uint64 b = handler.touched(i);
            SettlixBeacon.Record memory r = beacon.recordOf(b);
            (SettlixBeacon.Stage supported, bool covered, uint256 idx,) = beacon.stageOf(b);
            assertTrue(covered);
            assertEq(r.index, idx);
            assertLe(uint8(r.stage), uint8(supported));
            assertEq(uint8(r.stage), handler.maxStageSeen(b));
        }
        assertEq(beacon.recordWrites(), handler.writes());
    }
}
