
// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ShotLog} from "../contracts/ShotLog.sol";

/// @notice Minimal Foundry cheatcode interface.
/// @dev Avoids requiring forge-std as a project dependency.
interface DeployVm {
    function envAddress(string calldata name)
        external
        view
        returns (address);

    function startBroadcast() external;

    function stopBroadcast() external;
}

/// @title ShotLog Diana Deployment
/// @notice Guarded deployment of ShotLog to QoreChain Diana testnet.
/// @dev Uses the encrypted Foundry keystore selected through --account.
contract Deploy {
    DeployVm private constant VM =
        DeployVm(
            address(
                uint160(uint256(keccak256("hevm cheat code")))
            )
        );

    uint256 private constant DIANA_CHAIN_ID = 9800;

    // Keep at least 1 QOR in the deployer account before deployment.
    uint256 private constant MIN_DEPLOYER_BALANCE = 1 ether;

    // Standard EVM runtime bytecode size limit.
    uint256 private constant MAX_RUNTIME_CODE_SIZE = 24_576;

    string private constant COSMOS_CHAIN_ID = "qorechain-diana";

    error WrongNetwork(uint256 actual, uint256 expected);
    error MissingExpectedDeployer();
    error WrongDeployer(address actual, address expected);
    error InsufficientBalance(
        address deployer,
        uint256 available,
        uint256 required
    );
    error ZeroDeploymentAddress();
    error DeploymentHasNoCode(address deployed);
    error RuntimeCodeTooLarge(uint256 actual, uint256 maximum);
    error WrongCosmosChainId(bytes32 actual, bytes32 expected);
    error UnexpectedInitialState(uint256 actualRunId);

    /// @notice Deploy ShotLog after validating network and signer.
    /// @return shotLog The newly deployed ShotLog contract.
    function run() external returns (ShotLog shotLog) {
        // 1. Never deploy to an unexpected network.
        if (block.chainid != DIANA_CHAIN_ID) {
            revert WrongNetwork(block.chainid, DIANA_CHAIN_ID);
        }

        // 2. Require an explicitly configured expected deployer.
        address expectedDeployer =
            VM.envAddress("SHOTLOG_EXPECTED_DEPLOYER");

        if (expectedDeployer == address(0)) {
            revert MissingExpectedDeployer();
        }

        // 3. Confirm the selected Foundry sender is the QoreX account.
        address actualDeployer = tx.origin;

        if (actualDeployer != expectedDeployer) {
            revert WrongDeployer(
                actualDeployer,
                expectedDeployer
            );
        }

        // 4. Require a reasonable balance before creating a transaction.
        uint256 availableBalance = expectedDeployer.balance;

        if (availableBalance < MIN_DEPLOYER_BALANCE) {
            revert InsufficientBalance(
                expectedDeployer,
                availableBalance,
                MIN_DEPLOYER_BALANCE
            );
        }

        // 5. Broadcast exactly one contract-creation transaction.
        VM.startBroadcast();

        shotLog = new ShotLog(COSMOS_CHAIN_ID);

        VM.stopBroadcast();

        // 6. Verify the deployment address.
        address deployedAddress = address(shotLog);

        if (deployedAddress == address(0)) {
            revert ZeroDeploymentAddress();
        }

        // 7. Verify runtime bytecode exists and is within EVM limits.
        uint256 runtimeSize = deployedAddress.code.length;

        if (runtimeSize == 0) {
            revert DeploymentHasNoCode(deployedAddress);
        }

        if (runtimeSize > MAX_RUNTIME_CODE_SIZE) {
            revert RuntimeCodeTooLarge(
                runtimeSize,
                MAX_RUNTIME_CODE_SIZE
            );
        }

        // 8. Verify constructor configuration.
        bytes32 actualChain =
            keccak256(bytes(shotLog.chainId()));

        bytes32 expectedChain =
            keccak256(bytes(COSMOS_CHAIN_ID));

        if (actualChain != expectedChain) {
            revert WrongCosmosChainId(
                actualChain,
                expectedChain
            );
        }

        // 9. Verify the contract starts with clean initial state.
        uint256 initialRunId = shotLog.nextRunId();

        if (initialRunId != 0) {
            revert UnexpectedInitialState(initialRunId);
        }
    }
}
