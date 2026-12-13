// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Stands in for the ArbSys precompile at 0x64 in tests (and on a local anvil chain). arbBlockNumber() answers the value set
///      with setHead, or block.number when none is set. With burn on, it spends gas until it runs out (a starved sub-call).
contract MockArbSys {
    uint256 public head;
    bool public burn;

    function setHead(uint256 h) external {
        head = h;
    }

    function setBurn(bool b) external {
        burn = b;
    }

    function arbBlockNumber() external view returns (uint256) {
        if (burn) {
            uint256 x;
            for (uint256 i; i < type(uint256).max; ++i) x += i;
            return x;
        }
        return head == 0 ? block.number : head;
    }
}
