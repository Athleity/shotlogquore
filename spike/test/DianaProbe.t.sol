// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {DianaProbe} from "../src/DianaProbe.sol";

interface ProbeVm {
    function etch(address target, bytes calldata code) external;
    function expectRevert(bytes4 selector) external;
}

contract MockPQCKeyStatus {
    address private immutable registeredAccount;
    bool private immutable proven;

    constructor(address account, bool possessionProven) {
        registeredAccount = account;
        proven = possessionProven;
    }

    function pqcKeyStatus(address account) external view returns (bool, uint8, bytes memory, bool) {
        return (account == registeredAccount, 1, "registered-key", proven);
    }
}

contract MockPQCVerify {
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        pure
        returns (bool)
    {
        return keccak256(pubkey) == keccak256("registered-key") && keccak256(signature) == keccak256("signature")
            && keccak256(message) == keccak256("message");
    }
}

contract DianaProbeTest {
    ProbeVm private constant vm = ProbeVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant VERIFY = 0x0000000000000000000000000000000000000a01;
    address private constant KEY_STATUS = 0x0000000000000000000000000000000000000a02;

    function testPingSucceeds() public {
        DianaProbe probe = new DianaProbe();
        assert(probe.ping());
    }

    function testMeasuresVerificationUsingTheSendersRegisteredKey() public {
        DianaProbe probe = new DianaProbe();
        vm.etch(KEY_STATUS, address(new MockPQCKeyStatus(address(this), true)).code);
        vm.etch(VERIFY, address(new MockPQCVerify()).code);

        (bool valid, uint256 gasUsed) = probe.measureVerification("signature", "message");
        assert(valid);
        assert(gasUsed > 0);

        (valid,) = probe.measureVerification("signature", "changed message");
        assert(!valid);
    }

    function testRejectsAKeyWithoutProofOfPossession() public {
        DianaProbe probe = new DianaProbe();
        vm.etch(KEY_STATUS, address(new MockPQCKeyStatus(address(this), false)).code);

        vm.expectRevert(DianaProbe.UnusableKey.selector);
        probe.measureVerification("signature", "message");
    }

    function testRejectsAnInactiveVerifier() public {
        DianaProbe probe = new DianaProbe();
        vm.etch(KEY_STATUS, address(new MockPQCKeyStatus(address(this), true)).code);

        vm.expectRevert(DianaProbe.PrecompileUnavailable.selector);
        probe.measureVerification("signature", "message");
    }
}
