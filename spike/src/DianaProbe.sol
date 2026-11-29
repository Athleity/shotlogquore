// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IQorePQC {
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        view
        returns (bool valid);

    function pqcKeyStatus(address account)
        external
        view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven);
}

contract DianaProbe {
    address private constant VERIFY = 0x0000000000000000000000000000000000000a01;
    address private constant KEY_STATUS = 0x0000000000000000000000000000000000000a02;

    error PrecompileUnavailable();
    error UnusableKey();

    function ping() external pure returns (bool) {
        return true;
    }

    function measureVerification(bytes calldata signature, bytes calldata message)
        external
        view
        returns (bool valid, uint256 gasUsed)
    {
        (bool statusOk, bytes memory status) =
            KEY_STATUS.staticcall(abi.encodeCall(IQorePQC.pqcKeyStatus, (msg.sender)));
        if (!statusOk || status.length < 160) revert PrecompileUnavailable();

        (bool registered, uint8 algorithmId, bytes memory pubkey, bool proven) =
            abi.decode(status, (bool, uint8, bytes, bool));
        if (!registered || algorithmId != 1 || !proven) revert UnusableKey();

        bytes memory verifyCall = abi.encodeCall(IQorePQC.pqcVerify, (pubkey, signature, message));
        uint256 beforeVerify = gasleft();
        (bool verifyOk, bytes memory result) = VERIFY.staticcall(verifyCall);
        gasUsed = beforeVerify - gasleft();
        if (!verifyOk || result.length != 32) revert PrecompileUnavailable();
        valid = abi.decode(result, (bool));
    }
}
