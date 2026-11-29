// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ShotLog} from "../contracts/ShotLog.sol";

interface DeployVm {
    function envUint(string calldata name) external returns (uint256);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

contract Deploy {
    DeployVm private constant vm = DeployVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    error WrongNetwork(uint256 actual);

    function run() external returns (ShotLog shotLog) {
        if (block.chainid != 9800) revert WrongNetwork(block.chainid);

        vm.startBroadcast(vm.envUint("DEPLOYER_KEY"));
        shotLog = new ShotLog("qorechain-diana");
        vm.stopBroadcast();
    }
}
