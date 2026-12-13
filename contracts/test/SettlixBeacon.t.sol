// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {SettlixBase} from "./SettlixBase.sol";
import {SettlixBeacon} from "../src/SettlixBeacon.sol";

contract SettlixBeaconTest is SettlixBase {
    // ------------------------------------------------------------ constructor

    function test_constructor_sets_immutables() public view {
        assertEq(beacon.publisher(), publisher);
        assertEq(beacon.sequencerInbox(), INBOX);
        assertEq(beacon.rollup(), ROLLUP);
        assertEq(beacon.parentChainId(), 1);
        assertEq(beacon.checkpointCount(), 0);
    }

    function test_constructor_rejects_zero_addresses() public {
        vm.expectRevert(SettlixBeacon.ZeroAddress.selector);
        new SettlixBeacon(address(0), INBOX, ROLLUP, 1);
        vm.expectRevert(SettlixBeacon.ZeroAddress.selector);
        new SettlixBeacon(publisher, address(0), ROLLUP, 1);
        vm.expectRevert(SettlixBeacon.ZeroAddress.selector);
        new SettlixBeacon(publisher, INBOX, address(0), 1);
    }

    // ------------------------------------------------------------ publisher writes

    function test_post_appends_and_emits() public {
        vm.expectEmit(true, true, false, true, address(beacon));
        emit SettlixBeacon.CheckpointPosted(0, 10, 100, 19_999_000, keccak256(abi.encode(uint64(10))));
        _post(10, 100, 19_999_000);
        SettlixBeacon.Checkpoint memory c = beacon.checkpointAt(0);
        assertEq(c.batch, 10);
        assertEq(c.rhBlockUpTo, 100);
        assertEq(c.parentBlock, 19_999_000);
        assertEq(c.postedAt, block.timestamp);
        assertEq(beacon.lastPublisherWrite(), block.timestamp);
    }

    function test_sync_posts_many_and_finalizes() public {
        SettlixBeacon.CheckpointInput[] memory items = new SettlixBeacon.CheckpointInput[](3);
        items[0] = SettlixBeacon.CheckpointInput(10, 100, 19_999_000, bytes32(uint256(1)));
        items[1] = SettlixBeacon.CheckpointInput(11, 250, 19_999_010, bytes32(uint256(2)));
        items[2] = SettlixBeacon.CheckpointInput(14, 400, 19_999_050, bytes32(uint256(3)));
        vm.prank(publisher);
        beacon.sync(items, 19_999_010, bytes32(uint256(9)));
        assertEq(beacon.checkpointCount(), 3);
        assertEq(beacon.finalizedParentBlock(), 19_999_010);
        assertEq(beacon.finalizedParentHash(), bytes32(uint256(9)));
    }

    function test_sync_finality_only() public {
        vm.prank(publisher);
        beacon.sync(new SettlixBeacon.CheckpointInput[](0), 19_000_000, bytes32(uint256(9)));
        assertEq(beacon.finalizedParentBlock(), 19_000_000);
    }

    function test_sync_empty_reverts() public {
        vm.prank(publisher);
        vm.expectRevert(SettlixBeacon.Empty.selector);
        beacon.sync(new SettlixBeacon.CheckpointInput[](0), 0, bytes32(0));
    }

    function test_sync_too_many_reverts() public {
        SettlixBeacon.CheckpointInput[] memory items = new SettlixBeacon.CheckpointInput[](65);
        vm.prank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.TooMany.selector, 65, 64));
        beacon.sync(items, 0, bytes32(0));
    }

    // ------------------------------------------------------------ records

    function test_record_posted_then_final() public {
        _three();
        assertEq(uint8(beacon.record(150)), uint8(SettlixBeacon.Stage.Posted));
        SettlixBeacon.Record memory r = beacon.recordOf(150);
        assertEq(r.index, 1);
        _finalize(19_999_010);
        assertEq(uint8(beacon.record(150)), uint8(SettlixBeacon.Stage.Final));
        assertEq(beacon.recordWrites(), 2);
    }

    function test_record_emits_covering_batch() public {
        _three();
        vm.expectEmit(true, true, false, true, address(beacon));
        emit SettlixBeacon.BlockRecorded(251, alice, SettlixBeacon.Stage.Posted, 2, 14, 19_999_050);
        vm.prank(alice);
        beacon.record(251);
    }

    function test_record_boundaries() public {
        _three();
        (SettlixBeacon.Stage s, bool covered, uint256 idx,) = beacon.stageOf(100);
        assertTrue(covered);
        assertEq(idx, 0);
        assertEq(uint8(s), 1);
        (, covered, idx,) = beacon.stageOf(101);
        assertEq(idx, 1);
        (, covered, idx,) = beacon.stageOf(400);
        assertEq(idx, 2);
        (, covered,,) = beacon.stageOf(401);
        assertFalse(covered);
        // Block 1 lies before the first checkpoint's range start that we know, but checkpoint 0 reaches it:
        // it was posted no later than batch 10.
        (, covered, idx,) = beacon.stageOf(1);
        assertTrue(covered);
        assertEq(idx, 0);
    }

    function test_record_not_posted_reverts() public {
        _three();
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.NotPostedYet.selector, uint64(401)));
        beacon.record(401);
    }

    function test_record_on_empty_beacon_reverts() public {
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.NotPostedYet.selector, uint64(5)));
        beacon.record(5);
    }

    function test_views_on_empty_beacon_do_not_revert() public view {
        (SettlixBeacon.Checkpoint memory c, uint256 n) = beacon.latest();
        assertEq(n, 0);
        assertEq(c.batch, 0);
        (SettlixBeacon.Stage would,, bool covered,) = beacon.previewRecord(5);
        assertEq(uint8(would), 0);
        assertFalse(covered);
        assertEq(beacon.recent(10, 5).length, 0);
    }

    function test_recent_newest_first() public {
        _three();
        SettlixBeacon.Checkpoint[] memory out = beacon.recent(99, 2);
        assertEq(out.length, 2);
        assertEq(out[0].batch, 14);
        assertEq(out[1].batch, 11);
    }

    function test_previewRecord_matches_record() public {
        _three();
        (SettlixBeacon.Stage would,,,) = beacon.previewRecord(120);
        assertEq(uint8(would), 1);
        beacon.record(120);
        (would,,,) = beacon.previewRecord(120);
        assertEq(uint8(would), 0);
    }

    // ============================================================ HOSTILE

    // --- only the publisher writes checkpoints and finality

    function test_hostile_stranger_cannot_post_finalize_or_sync() public {
        vm.startPrank(mallory);
        vm.expectRevert(SettlixBeacon.NotPublisher.selector);
        beacon.post(1, 1, 1, bytes32(uint256(1)));
        vm.expectRevert(SettlixBeacon.NotPublisher.selector);
        beacon.finalize(1, bytes32(uint256(1)));
        vm.expectRevert(SettlixBeacon.NotPublisher.selector);
        beacon.sync(new SettlixBeacon.CheckpointInput[](1), 1, bytes32(uint256(1)));
        vm.stopPrank();
    }

    // --- caller-chosen partial inputs: a hint can never pick a different checkpoint

    function test_hostile_wrong_hint_reverts_with_the_right_index() public {
        _three();
        // 150 is covered first by checkpoint 1. Checkpoint 2 also "reaches" 150 (upTo 400) but is not the first.
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.WrongHint.selector, uint256(2), uint256(1)));
        beacon.recordWithHint(150, 2);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.WrongHint.selector, uint256(0), uint256(1)));
        beacon.recordWithHint(150, 0);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.WrongHint.selector, uint256(77), uint256(1)));
        beacon.recordWithHint(150, 77);
        assertEq(uint8(beacon.recordOf(150).stage), 0);
        assertEq(uint8(beacon.recordWithHint(150, 1)), 1);
        assertEq(beacon.recordOf(150).index, 1);
    }

    function test_hostile_hint_for_unposted_block_reverts() public {
        _three();
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.NotPostedYet.selector, uint64(500)));
        beacon.recordWithHint(500, 2);
    }

    // --- stale proofs: an old hint stays exactly right; checkpoints never go back; nothing from the future

    function test_hostile_old_hint_still_valid_after_appends() public {
        _three();
        uint256 hint = 1; // computed before more checkpoints arrive
        _post(15, 500, 19_999_060);
        _post(20, 900, 19_999_100);
        assertEq(uint8(beacon.recordWithHint(200, hint)), 1);
        (,, uint256 idx,) = beacon.stageOf(200);
        assertEq(idx, hint);
    }

    function test_hostile_checkpoints_never_go_back() public {
        _three();
        vm.startPrank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.BatchNotAfterLast.selector, uint64(14), uint64(14)));
        beacon.post(14, 500, 19_999_060, bytes32(uint256(1)));
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.BatchNotAfterLast.selector, uint64(12), uint64(14)));
        beacon.post(12, 500, 19_999_060, bytes32(uint256(1)));
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.RangeNotAfterLast.selector, uint64(400), uint64(400)));
        beacon.post(15, 400, 19_999_060, bytes32(uint256(1)));
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.ParentBlockBeforeLast.selector, uint64(19_999_049), uint64(19_999_050)));
        beacon.post(15, 500, 19_999_049, bytes32(uint256(1)));
        vm.stopPrank();
    }

    function test_hostile_future_parent_block_reverts() public {
        vm.prank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.ParentBlockInFuture.selector, uint64(20_000_001), uint256(20_000_000)));
        beacon.post(1, 10, 20_000_001, bytes32(uint256(1)));
        vm.prank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.ParentBlockInFuture.selector, uint64(20_000_001), uint256(20_000_000)));
        beacon.finalize(20_000_001, bytes32(uint256(1)));
    }

    function test_hostile_future_rh_block_reverts() public {
        vm.prank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.BlockNotYetOnChain.selector, uint64(1_000_000), uint256(1_000_000)));
        beacon.post(1, 1_000_000, 19_000_000, bytes32(uint256(1)));
    }

    function test_hostile_batch_gap_capped() public {
        _post(10, 100, 19_999_000);
        vm.prank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.BatchGapTooLarge.selector, uint64(5_011), uint64(10)));
        beacon.post(5_011, 200, 19_999_001, bytes32(uint256(1)));
        _post(5_010, 200, 19_999_001); // exactly the cap is fine
    }

    function test_hostile_finality_never_goes_back() public {
        _finalize(19_999_000);
        vm.startPrank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.FinalityNotAfterLast.selector, uint64(19_999_000), uint64(19_999_000)));
        beacon.finalize(19_999_000, bytes32(uint256(1)));
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.FinalityNotAfterLast.selector, uint64(19_998_000), uint64(19_999_000)));
        beacon.finalize(19_998_000, bytes32(uint256(1)));
        vm.stopPrank();
    }

    function test_hostile_zero_hashes_rejected() public {
        vm.startPrank(publisher);
        vm.expectRevert(SettlixBeacon.ZeroHash.selector);
        beacon.post(1, 10, 19_000_000, bytes32(0));
        vm.expectRevert(SettlixBeacon.ZeroHash.selector);
        beacon.finalize(19_000_000, bytes32(0));
        vm.stopPrank();
    }

    function test_hostile_sync_is_all_or_nothing() public {
        SettlixBeacon.CheckpointInput[] memory items = new SettlixBeacon.CheckpointInput[](3);
        items[0] = SettlixBeacon.CheckpointInput(10, 100, 19_999_000, bytes32(uint256(1)));
        items[1] = SettlixBeacon.CheckpointInput(11, 250, 19_999_010, bytes32(uint256(2)));
        items[2] = SettlixBeacon.CheckpointInput(11, 300, 19_999_020, bytes32(uint256(3))); // repeated batch number
        vm.prank(publisher);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.BatchNotAfterLast.selector, uint64(11), uint64(11)));
        beacon.sync(items, 19_999_010, bytes32(uint256(9)));
        assertEq(beacon.checkpointCount(), 0);
        assertEq(beacon.finalizedParentBlock(), 0);
    }

    // --- gas-starved sub-calls are never read as "absent"

    function test_hostile_starved_head_read_reverts_record_and_writes_nothing() public {
        _three();
        arb.setBurn(true);
        (bool ok,) = address(beacon).call{gas: 200_000}(abi.encodeCall(SettlixBeacon.record, (150)));
        assertFalse(ok);
        (ok,) = address(beacon).call{gas: 200_000}(abi.encodeCall(SettlixBeacon.recordWithHint, (150, 1)));
        assertFalse(ok);
        uint64[] memory list = new uint64[](2);
        list[0] = 150;
        list[1] = 300;
        (ok,) = address(beacon).call{gas: 300_000}(abi.encodeCall(SettlixBeacon.recordMany, (list)));
        assertFalse(ok);
        assertEq(uint8(beacon.recordOf(150).stage), 0);
        assertEq(uint8(beacon.recordOf(300).stage), 0);
        assertEq(beacon.recordWrites(), 0);
        arb.setBurn(false);
        assertEq(uint8(beacon.record(150)), 1);
    }

    function test_hostile_starved_head_read_reverts_post() public {
        arb.setBurn(true);
        vm.prank(publisher);
        (bool ok,) = address(beacon).call{gas: 300_000}(abi.encodeCall(SettlixBeacon.post, (1, 10, 19_000_000, bytes32(uint256(1)))));
        assertFalse(ok);
        assertEq(beacon.checkpointCount(), 0);
    }

    function test_hostile_record_with_just_too_little_gas_leaves_no_partial_state() public {
        _three();
        // Try every gas limit in a range: either the full record is written or nothing is.
        for (uint256 g = 20_000; g < 120_000; g += 2_500) {
            uint256 before = beacon.recordWrites();
            (bool ok,) = address(beacon).call{gas: g}(abi.encodeCall(SettlixBeacon.record, (uint64(110 + g / 2_500))));
            SettlixBeacon.Record memory r = beacon.recordOf(uint64(110 + g / 2_500));
            if (ok) {
                assertEq(uint8(r.stage), 1);
                assertEq(beacon.recordWrites(), before + 1);
            } else {
                assertEq(uint8(r.stage), 0);
                assertEq(beacon.recordWrites(), before);
            }
        }
    }

    // --- a minor record never blocks a real change (no rate window)

    function test_hostile_early_posted_record_cannot_block_final() public {
        _three();
        vm.prank(mallory);
        beacon.record(150); // Posted, recorded the moment it became possible
        _finalize(19_999_010);
        vm.prank(alice);
        assertEq(uint8(beacon.record(150)), 2); // immediately, same block, no waiting window
        assertEq(uint8(beacon.recordOf(150).stage), 2);
    }

    function test_hostile_same_stage_again_is_refused_not_overwritten() public {
        _three();
        vm.prank(alice);
        beacon.record(150);
        uint64 at = beacon.recordOf(150).at;
        vm.warp(block.timestamp + 100);
        vm.prank(mallory);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.NothingNew.selector, uint64(150), SettlixBeacon.Stage.Posted));
        beacon.record(150);
        assertEq(beacon.recordOf(150).at, at);
    }

    function test_hostile_final_record_cannot_be_downgraded() public {
        _three();
        _finalize(19_999_050);
        beacon.record(300);
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.NothingNew.selector, uint64(300), SettlixBeacon.Stage.Final));
        beacon.record(300);
        assertEq(uint8(beacon.recordOf(300).stage), 2);
    }

    function test_hostile_recordMany_skips_without_failing_the_list() public {
        _three();
        beacon.record(150);
        uint64[] memory list = new uint64[](4);
        list[0] = 150; // already Posted: skipped
        list[1] = 9_999; // not posted: skipped
        list[2] = 300; // recorded
        list[3] = 999_999_999; // beyond the chain head: skipped
        SettlixBeacon.Stage[] memory w = beacon.recordMany(list);
        assertEq(uint8(w[0]), 0);
        assertEq(uint8(w[1]), 0);
        assertEq(uint8(w[2]), 1);
        assertEq(uint8(w[3]), 0);
        assertEq(uint8(beacon.recordOf(300).stage), 1);
    }

    function test_hostile_recordMany_limits() public {
        vm.expectRevert(SettlixBeacon.Empty.selector);
        beacon.recordMany(new uint64[](0));
        vm.expectRevert(abi.encodeWithSelector(SettlixBeacon.TooMany.selector, 65, 64));
        beacon.recordMany(new uint64[](65));
    }

    function test_hostile_record_cannot_claim_final_before_finality() public {
        _three();
        _finalize(19_999_005); // before checkpoint 1's parent block
        assertEq(uint8(beacon.record(50)), 2); // checkpoint 0 (19_999_000) is final
        assertEq(uint8(beacon.record(150)), 1); // checkpoint 1 (19_999_010) is not
    }
}
