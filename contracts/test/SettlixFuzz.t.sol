// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SettlixBase} from "./SettlixBase.sol";
import {SettlixBeacon} from "../src/SettlixBeacon.sol";

contract SettlixFuzzTest is SettlixBase {
    /// The on-chain search agrees with a linear scan for any list of checkpoints and any block.
    function testFuzz_cover_matches_linear_scan(uint64[8] memory steps, uint64 probe) public {
        uint64 upTo;
        uint64 batch;
        uint64[] memory ups = new uint64[](8);
        for (uint256 i; i < 8; ++i) {
            upTo += uint64(bound(steps[i], 1, 50_000));
            batch += uint64(bound(steps[i] >> 32, 1, 5_000));
            ups[i] = upTo;
            _post(batch, upTo, uint64(19_000_000 + i));
        }
        probe = uint64(bound(probe, 0, upTo + 10));
        (, bool covered, uint256 idx,) = beacon.stageOf(probe);
        bool expectCovered = probe <= upTo;
        assertEq(covered, expectCovered);
        if (expectCovered) {
            uint256 linear;
            while (ups[linear] < probe) ++linear;
            assertEq(idx, linear);
            // and the hint check accepts exactly that index and nothing else
            for (uint256 h; h < 8; ++h) {
                if (h == linear) continue;
                vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.WrongHint.selector, h, linear));
                beacon.recordWithHint(probe, h);
            }
            if (probe < 1_000_000) {
                beacon.recordWithHint(probe, linear);
                assertEq(beacon.recordOf(probe).index, linear);
            }
        }
    }

    /// The recorded stage equals what finality supports at the time of the call.
    function testFuzz_stage_follows_finality(uint64 finalBlock, uint64 probe) public {
        _three();
        finalBlock = uint64(bound(finalBlock, 1, 20_000_000));
        probe = uint64(bound(probe, 1, 400));
        _finalize(finalBlock);
        (,, uint256 idx, SettlixBeacon.Checkpoint memory c) = beacon.stageOf(probe);
        SettlixBeacon.Stage s = beacon.record(probe);
        assertEq(uint8(s), c.parentBlock <= finalBlock ? 2 : 1);
        assertEq(beacon.recordOf(probe).index, idx);
    }

    /// Any checkpoint that moves something backwards is refused.
    function testFuzz_post_rejects_any_backward_step(uint64 batch, uint64 upTo, uint64 parentBlock) public {
        _three(); // last: batch 14, upTo 400, parent 19_999_050
        batch = uint64(bound(batch, 0, 6_000));
        upTo = uint64(bound(upTo, 0, 999_999));
        parentBlock = uint64(bound(parentBlock, 19_998_000, 20_000_000));
        bool ok = batch > 14 && batch - 14 <= 5_000 && upTo > 400 && parentBlock >= 19_999_050;
        vm.prank(publisher);
        if (!ok) vm.expectRevert();
        beacon.post(batch, upTo, parentBlock, bytes32(uint256(1)));
        assertEq(beacon.checkpointCount(), ok ? 4 : 3);
    }
}
