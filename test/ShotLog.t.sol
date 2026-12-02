// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ShotLog} from "../contracts/ShotLog.sol";

interface ShotLogVm {
    function etch(address target, bytes calldata code) external;
    function prank(address sender) external;
    function roll(uint256 newHeight) external;
    function expectRevert(bytes4 revertData) external;
    function expectRevert(bytes calldata revertData) external;
}

contract MockPQCKeyStatus {
    bool private immutable registered;
    uint8 private immutable algorithmId;
    bool private immutable proven;

    constructor(bool r, uint8 a, bool p) {
        registered = r;
        algorithmId = a;
        proven = p;
    }

    function pqcKeyStatus(address)
        external view returns (bool, uint8, bytes memory, bool)
    {
        return (registered, algorithmId, bytes("registered-key"), proven);
    }
}

// Test-only verifier. This does NOT implement ML-DSA-87.
contract MockPQCVerifier {
    function pqcVerify(
        bytes calldata pubkey,
        bytes calldata signature,
        bytes calldata message
    ) external pure returns (bool) {
        if (keccak256(pubkey) != keccak256(bytes("registered-key"))) {
            return false;
        }
        if (signature.length != 4627) return false;

        bytes32 digest;
        assembly {
            digest := calldataload(signature.offset)
        }
        return digest == keccak256(message);
    }
}

contract AuthorScopedPlanMock {
    mapping(address => mapping(bytes32 => uint256)) public commitmentBlock;

    function commit(bytes32 planHash) external {
        require(commitmentBlock[msg.sender][planHash] == 0);
        commitmentBlock[msg.sender][planHash] = block.number;
    }
}

contract ShotLogTest {
    ShotLogVm private constant vm =
        ShotLogVm(address(uint160(uint256(keccak256("hevm cheat code")))));

    address private constant VERIFY =
        0x0000000000000000000000000000000000000a01;
    address private constant KEY_STATUS =
        0x0000000000000000000000000000000000000a02;

    address private constant AUTHOR = address(0xA11CE);
    address private constant OTHER_AUTHOR = address(0xB0B);
    address private constant ATTESTER_ONE = address(0xC0FFEE);
    address private constant ATTESTER_TWO = address(0xD00D);

    bytes32 private constant PLAN_A = keccak256("plan-A");
    bytes32 private constant MANIFEST_A = keccak256("manifest-A");
    bytes32 private constant MANIFEST_B = keccak256("manifest-B");
    bytes32 private constant RESULT_A = keccak256("result-A");
    bytes32 private constant RESULT_B = keccak256("result-B");

    ShotLog private shotLog;

    function setUp() public {
        shotLog = new ShotLog("qorechain-diana");
        _installKeyStatus(true, 1, true);
        _installVerifier();
    }

    function _installKeyStatus(bool r, uint8 a, bool p) internal {
        MockPQCKeyStatus mock = new MockPQCKeyStatus(r, a, p);
        vm.etch(KEY_STATUS, address(mock).code);
    }

    function _installVerifier() internal {
        MockPQCVerifier mock = new MockPQCVerifier();
        vm.etch(VERIFY, address(mock).code);
    }

    function _signature(bytes memory message)
        internal pure returns (bytes memory signature)
    {
        signature = new bytes(4627);
        bytes32 digest = keccak256(message);
        assembly {
            mstore(add(signature, 0x20), digest)
        }
    }

    function _commitPlan(address author, bytes32 planHash) internal {
        bytes memory sig = _signature(
            shotLog.expectedPlanMessage(author, planHash)
        );
        vm.prank(author);
        shotLog.commitPlan(planHash, sig);
    }

    function _submit(
        address author,
        bytes32 manifestHash,
        bytes32 resultHash,
        ShotLog.Outcome outcome,
        bytes32 planHash
    ) internal returns (uint256) {
        bytes memory sig = _signature(
            shotLog.expectedSubmitMessage(
                author, manifestHash, resultHash, outcome, planHash
            )
        );
        vm.prank(author);
        return shotLog.submitRun(
            manifestHash, resultHash, outcome, planHash, sig
        );
    }

    function _attest(
        address attester,
        uint256 runId,
        bool agrees,
        bytes32 replicaHash
    ) internal {
        bytes memory sig = _signature(
            shotLog.expectedAttestMessage(
                attester, runId, agrees, replicaHash
            )
        );
        vm.prank(attester);
        shotLog.attest(runId, agrees, replicaHash, sig);
    }

    // Revert helpers construct signatures BEFORE setting expectRevert.
    function _expectCommitRevert(
        address author,
        bytes32 planHash,
        bytes memory reason
    ) internal {
        bytes memory sig = _signature(
            shotLog.expectedPlanMessage(author, planHash)
        );
        vm.expectRevert(reason);
        vm.prank(author);
        shotLog.commitPlan(planHash, sig);
    }

    function _expectSubmitRevert(
        address author,
        bytes32 manifestHash,
        bytes32 resultHash,
        ShotLog.Outcome outcome,
        bytes32 planHash,
        bytes memory reason
    ) internal {
        bytes memory sig = _signature(
            shotLog.expectedSubmitMessage(
                author, manifestHash, resultHash, outcome, planHash
            )
        );
        vm.expectRevert(reason);
        vm.prank(author);
        shotLog.submitRun(
            manifestHash, resultHash, outcome, planHash, sig
        );
    }

    function _expectAttestRevert(
        address attester,
        uint256 runId,
        bool agrees,
        bytes32 replicaHash,
        bytes memory reason
    ) internal {
        bytes memory sig = _signature(
            shotLog.expectedAttestMessage(
                attester, runId, agrees, replicaHash
            )
        );
        vm.expectRevert(reason);
        vm.prank(attester);
        shotLog.attest(runId, agrees, replicaHash, sig);
    }

    // Deployment and plan commitment

    function testConstructorStoresDianaChainId() public view {
        assert(
            keccak256(bytes(shotLog.chainId())) ==
            keccak256(bytes("qorechain-diana"))
        );
        assert(shotLog.nextRunId() == 0);
    }

    function testCommitPlanStoresPlanAndIncrementsNonce() public {
        _commitPlan(AUTHOR, PLAN_A);

        (address planAuthor, uint64 height, uint64 time, bytes32 keyHash) =
            shotLog.plans(PLAN_A);

        assert(planAuthor == AUTHOR);
        assert(height == uint64(block.number));
        assert(time == uint64(block.timestamp));
        assert(keyHash == keccak256(bytes("registered-key")));
        assert(shotLog.nonces(AUTHOR) == 1);
    }

    function testCommitPlanRejectsZeroHash() public {
        _expectCommitRevert(
            AUTHOR, bytes32(0),
            abi.encodeWithSelector(ShotLog.EmptyHash.selector)
        );
    }

    function testCommitPlanRejectsDuplicate() public {
        _commitPlan(AUTHOR, PLAN_A);
        _expectCommitRevert(
            AUTHOR, PLAN_A,
            abi.encodeWithSelector(ShotLog.PlanExists.selector)
        );
    }

    function testProposedAuthorScopedModelAcceptsEquivalentPlans() public {
        AuthorScopedPlanMock proposed = new AuthorScopedPlanMock();
        vm.roll(100);
        vm.prank(AUTHOR);
        proposed.commit(PLAN_A);
        vm.roll(101);
        vm.prank(OTHER_AUTHOR);
        proposed.commit(PLAN_A);

        assert(proposed.commitmentBlock(AUTHOR, PLAN_A) == 100);
        assert(proposed.commitmentBlock(OTHER_AUTHOR, PLAN_A) == 101);
    }

    function testCommitPlanRejectsUnregisteredKey() public {
        _installKeyStatus(false, 1, true);
        _expectCommitRevert(
            AUTHOR, PLAN_A,
            abi.encodeWithSelector(ShotLog.NotRegistered.selector)
        );
    }

    function testCommitPlanRejectsWrongAlgorithm() public {
        _installKeyStatus(true, 2, true);
        _expectCommitRevert(
            AUTHOR, PLAN_A,
            abi.encodeWithSelector(ShotLog.WrongAlgorithm.selector, uint8(2))
        );
    }

    function testCommitPlanRejectsUnprovenKey() public {
        _installKeyStatus(true, 1, false);
        _expectCommitRevert(
            AUTHOR, PLAN_A,
            abi.encodeWithSelector(ShotLog.PossessionNotProven.selector)
        );
    }

    function testCommitPlanRejectsUnavailableKeyStatus() public {
        vm.etch(KEY_STATUS, bytes(""));
        _expectCommitRevert(
            AUTHOR, PLAN_A,
            abi.encodeWithSelector(ShotLog.PrecompileUnavailable.selector)
        );
    }

    function testCommitPlanRejectsUnavailableVerifier() public {
        vm.etch(VERIFY, bytes(""));
        _expectCommitRevert(
            AUTHOR, PLAN_A,
            abi.encodeWithSelector(ShotLog.PrecompileUnavailable.selector)
        );
    }

    function testCommitPlanRejectsBadSignatureLength() public {
        bytes memory sig = new bytes(4626);
        vm.expectRevert(ShotLog.BadSignature.selector);
        vm.prank(AUTHOR);
        shotLog.commitPlan(PLAN_A, sig);
    }

    function testCommitPlanRejectsInvalidSignature() public {
        bytes memory sig = new bytes(4627);
        vm.expectRevert(ShotLog.BadSignature.selector);
        vm.prank(AUTHOR);
        shotLog.commitPlan(PLAN_A, sig);
    }

    // Run submission and author history

    function testSubmitRejectsZeroManifestHash() public {
        _expectSubmitRevert(
            AUTHOR, bytes32(0), RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0),
            abi.encodeWithSelector(ShotLog.EmptyHash.selector)
        );
    }

    function testCompletedRunRejectsZeroResultHash() public {
        _expectSubmitRevert(
            AUTHOR, MANIFEST_A, bytes32(0),
            ShotLog.Outcome.Completed, bytes32(0),
            abi.encodeWithSelector(ShotLog.EmptyHash.selector)
        );
    }

    function testSubmitRecordsCompletedRunAndAuthorHead() public {
        uint256 id = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        ShotLog.Run memory run = shotLog.getRun(id);
        bytes32 expectedHead = keccak256(
            abi.encode(
                id, MANIFEST_A, RESULT_A,
                ShotLog.Outcome.Completed, bytes32(0)
            )
        );

        assert(id == 1);
        assert(shotLog.nextRunId() == 1);
        assert(run.author == AUTHOR);
        assert(run.outcome == ShotLog.Outcome.Completed);
        assert(run.manifestHash == MANIFEST_A);
        assert(run.resultHash == RESULT_A);
        assert(run.prevHead == bytes32(0));
        assert(run.keyHash == keccak256(bytes("registered-key")));
        assert(run.agrees == 0 && run.disagrees == 0);
        assert(shotLog.headOf(AUTHOR) == expectedHead);
        assert(shotLog.nonces(AUTHOR) == 1);
    }

    function testSubmitChainsAuthorsHistory() public {
        uint256 first = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );
        bytes32 firstHead = shotLog.headOf(AUTHOR);

        uint256 second = _submit(
            AUTHOR, MANIFEST_B, RESULT_B,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        ShotLog.Run memory run = shotLog.getRun(second);
        bytes32 expectedHead = keccak256(
            abi.encode(
                second, MANIFEST_B, RESULT_B,
                ShotLog.Outcome.Completed, firstHead
            )
        );

        assert(first == 1 && second == 2);
        assert(run.prevHead == firstHead);
        assert(shotLog.headOf(AUTHOR) == expectedHead);
        assert(shotLog.nonces(AUTHOR) == 2);
    }

    function testRecordsFailedAndAbortedRunsWithZeroResult() public {
        uint256 failed = _submit(
            AUTHOR, MANIFEST_A, bytes32(0),
            ShotLog.Outcome.Failed, bytes32(0)
        );
        uint256 aborted = _submit(
            AUTHOR, MANIFEST_B, bytes32(0),
            ShotLog.Outcome.Aborted, bytes32(0)
        );

        ShotLog.Run memory failedRun = shotLog.getRun(failed);
        ShotLog.Run memory abortedRun = shotLog.getRun(aborted);

        assert(failedRun.outcome == ShotLog.Outcome.Failed);
        assert(abortedRun.outcome == ShotLog.Outcome.Aborted);
    }

    function testSubmitRejectsUnknownPlan() public {
        _expectSubmitRevert(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, PLAN_A,
            abi.encodeWithSelector(ShotLog.PlanNotFound.selector)
        );
    }

    function testSubmitRejectsAnotherAuthorsPlan() public {
        _commitPlan(AUTHOR, PLAN_A);
        _expectSubmitRevert(
            OTHER_AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, PLAN_A,
            abi.encodeWithSelector(ShotLog.PlanNotYours.selector)
        );
    }

    function testSubmitRejectsPlanInSameBlock() public {
        _commitPlan(AUTHOR, PLAN_A);
        _expectSubmitRevert(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, PLAN_A,
            abi.encodeWithSelector(ShotLog.PlanTooRecent.selector)
        );
    }

    function testSubmitAcceptsPlanInLaterBlock() public {
        _commitPlan(AUTHOR, PLAN_A);
        vm.roll(block.number + 1);

        uint256 id = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, PLAN_A
        );

        ShotLog.Run memory run = shotLog.getRun(id);
        assert(run.planHash == PLAN_A);
        assert(shotLog.nonces(AUTHOR) == 2);
    }

    function testLegacyPlanKeepsItsOriginalRecordAcrossLaterRunReferences() public {
        uint64 commitmentBlock = 100;
        vm.roll(commitmentBlock);
        _commitPlan(AUTHOR, PLAN_A);

        vm.roll(commitmentBlock + 1);
        uint256 first = _submit(AUTHOR, MANIFEST_A, RESULT_A, ShotLog.Outcome.Completed, PLAN_A);
        vm.roll(commitmentBlock + 2);
        uint256 second = _submit(AUTHOR, MANIFEST_B, RESULT_B, ShotLog.Outcome.Completed, PLAN_A);

        (address planAuthor, uint64 height,, bytes32 keyHash) = shotLog.plans(PLAN_A);
        ShotLog.Run memory firstRun = shotLog.getRun(first);
        ShotLog.Run memory secondRun = shotLog.getRun(second);
        assert(planAuthor == AUTHOR && height == commitmentBlock);
        assert(keyHash == keccak256(bytes("registered-key")));
        assert(firstRun.planHash == PLAN_A && height < firstRun.blockNumber);
        assert(secondRun.planHash == PLAN_A && height < secondRun.blockNumber);
    }

    function testSubmitRejectsSignatureFromOldNonce() public {
        bytes memory stale = _signature(
            shotLog.expectedSubmitMessage(
                AUTHOR, MANIFEST_A, RESULT_A,
                ShotLog.Outcome.Completed, bytes32(0)
            )
        );

        _commitPlan(AUTHOR, PLAN_A);

        vm.expectRevert(ShotLog.BadSignature.selector);
        vm.prank(AUTHOR);
        shotLog.submitRun(
            MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0), stale
        );
    }

    function testGetRunRejectsUnknownId() public {
        vm.expectRevert(abi.encodeWithSelector(ShotLog.NoSuchRun.selector, uint256(999)));
        shotLog.getRun(999);
    }

    // Independent replication attestations

    function testAuthorCannotAttestToOwnRun() public {
        uint256 id = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        _expectAttestRevert(
            AUTHOR, id, true, RESULT_A,
            abi.encodeWithSelector(ShotLog.AuthorCannotAttest.selector)
        );
    }

    function testAttestationRejectsUnknownRun() public {
        _expectAttestRevert(
            ATTESTER_ONE, 999, true, RESULT_A,
            abi.encodeWithSelector(ShotLog.NoSuchRun.selector, uint256(999))
        );
    }

    function testAttestationRejectsNonCompletedRun() public {
        uint256 id = _submit(
            AUTHOR, MANIFEST_A, bytes32(0),
            ShotLog.Outcome.Failed, bytes32(0)
        );

        _expectAttestRevert(
            ATTESTER_ONE, id, true, RESULT_A,
            abi.encodeWithSelector(ShotLog.RunNotCompleted.selector)
        );
    }

    function testAttestationRejectsZeroReplicaHash() public {
        uint256 id = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        _expectAttestRevert(
            ATTESTER_ONE, id, true, bytes32(0),
            abi.encodeWithSelector(ShotLog.EmptyHash.selector)
        );
    }

    function testAttestationRecordsAgreementAndDisagreement() public {
        uint256 id = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        _attest(ATTESTER_ONE, id, true, RESULT_A);
        _attest(ATTESTER_TWO, id, false, RESULT_B);

        ShotLog.Run memory run = shotLog.getRun(id);

        assert(run.agrees == 1);
        assert(run.disagrees == 1);
        assert(shotLog.attested(id, ATTESTER_ONE));
        assert(shotLog.attested(id, ATTESTER_TWO));
        assert(shotLog.nonces(ATTESTER_ONE) == 1);
        assert(shotLog.nonces(ATTESTER_TWO) == 1);
    }

    function testAttesterCannotAttestTwiceToSameRun() public {
        uint256 id = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        _attest(ATTESTER_ONE, id, true, RESULT_A);

        _expectAttestRevert(
            ATTESTER_ONE, id, false, RESULT_B,
            abi.encodeWithSelector(ShotLog.AlreadyAttested.selector)
        );
    }

    function testAttesterCanAttestToDifferentRuns() public {
        uint256 first = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );
        uint256 second = _submit(
            OTHER_AUTHOR, MANIFEST_B, RESULT_B,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        _attest(ATTESTER_ONE, first, true, RESULT_A);
        _attest(ATTESTER_ONE, second, true, RESULT_B);

        assert(shotLog.attested(first, ATTESTER_ONE));
        assert(shotLog.attested(second, ATTESTER_ONE));
        assert(shotLog.nonces(ATTESTER_ONE) == 2);
    }

    function testAttestationRejectsInvalidSignature() public {
        uint256 id = _submit(
            AUTHOR, MANIFEST_A, RESULT_A,
            ShotLog.Outcome.Completed, bytes32(0)
        );

        bytes memory sig = new bytes(4627);

        vm.expectRevert(ShotLog.BadSignature.selector);
        vm.prank(ATTESTER_ONE);
        shotLog.attest(id, true, RESULT_A, sig);

        assert(!shotLog.attested(id, ATTESTER_ONE));
    }
}
