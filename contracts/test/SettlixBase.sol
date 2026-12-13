// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {Test} from "forge-std/Test.sol";
import {SettlixBeacon} from "../src/SettlixBeacon.sol";
import {MockArbSys} from "./mocks/MockArbSys.sol";

abstract contract SettlixBase is Test {
    SettlixBeacon internal beacon;
    MockArbSys internal arb;
    address internal publisher = makeAddr("publisher");
    address internal alice = makeAddr("alice");
    address internal mallory = makeAddr("mallory");
    address internal constant INBOX = 0xBd0D173EEb87D57A09521c24388a12789F33ba96;
    address internal constant ROLLUP = 0x23A19d23e89166adedbDcB432518AB01e4272D94;

    function setUp() public virtual {
        MockArbSys impl = new MockArbSys();
        vm.etch(address(0x64), address(impl).code);
        arb = MockArbSys(address(0x64));
        arb.setHead(1_000_000);
        vm.roll(20_000_000); // Ethereum block the sequencer has seen
        vm.warp(1_800_000_000);
        beacon = new SettlixBeacon(publisher, INBOX, ROLLUP, 1);
    }

    function _post(uint64 batch, uint64 upTo, uint64 parentBlock) internal {
        vm.prank(publisher);
        beacon.post(batch, upTo, parentBlock, keccak256(abi.encode(batch)));
    }

    function _finalize(uint64 parentBlock) internal {
        vm.prank(publisher);
        beacon.finalize(parentBlock, keccak256(abi.encode("final", parentBlock)));
    }

    /// Three checkpoints: batch 10 covers ..100, batch 11 covers 101..250, batch 14 covers 251..400.
    function _three() internal {
        _post(10, 100, 19_999_000);
        _post(11, 250, 19_999_010);
        _post(14, 400, 19_999_050);
    }
}
