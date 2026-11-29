// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IQorePQC} from "./IQorePQC.sol";

contract ShotLog {
    enum Outcome {
        Completed,
        Failed,
        Aborted
    }

    struct Run {
        address author;
        uint64 blockNumber;
        uint64 timestamp;
        Outcome outcome;
        bytes32 manifestHash;
        bytes32 resultHash;
        bytes32 planHash;
        bytes32 prevHead;
        bytes32 keyHash;
        uint32 agrees;
        uint32 disagrees;
    }

    struct Plan {
        address author;
        uint64 blockNumber;
        uint64 timestamp;
        bytes32 keyHash;
    }

    address private constant VERIFY = 0x0000000000000000000000000000000000000a01;
    address private constant KEY_STATUS = 0x0000000000000000000000000000000000000a02;
    bytes16 private constant HEX = "0123456789abcdef";

    string public chainId;
    uint256 public nextRunId;
    mapping(uint256 => Run) public runs;
    mapping(bytes32 => Plan) public plans;
    mapping(address => bytes32) public headOf;
    mapping(address => uint256) public nonces;
    mapping(uint256 => mapping(address => bool)) public attested;

    error NotRegistered();
    error WrongAlgorithm(uint8 got);
    error PossessionNotProven();
    error BadSignature();
    error PrecompileUnavailable();
    error NoSuchRun(uint256 runId);
    error AuthorCannotAttest();
    error AlreadyAttested();
    error EmptyHash();
    error RunNotCompleted();
    error PlanExists();
    error PlanNotFound();
    error PlanNotYours();
    error PlanTooRecent();

    event PlanCommitted(bytes32 indexed planHash, address indexed author, bytes32 keyHash);
    event RunSubmitted(
        uint256 indexed runId,
        address indexed author,
        Outcome outcome,
        bytes32 manifestHash,
        bytes32 resultHash,
        bytes32 planHash,
        bytes32 prevHead,
        bytes32 newHead,
        bytes32 keyHash
    );
    event Attested(
        uint256 indexed runId, address indexed attester, bool agrees, bytes32 replicaResultHash, bytes32 keyHash
    );

    constructor(string memory cosmosChainId) {
        chainId = cosmosChainId;
    }

    function commitPlan(bytes32 planHash, bytes calldata signature) external {
        if (planHash == bytes32(0)) revert EmptyHash();
        if (plans[planHash].author != address(0)) revert PlanExists();

        bytes memory pubkey = _requireKey(msg.sender);
        _verify(pubkey, signature, expectedPlanMessage(msg.sender, planHash));

        bytes32 keyHash = keccak256(pubkey);
        (uint64 height, uint64 time) = _blockStamp();
        nonces[msg.sender]++;
        plans[planHash] = Plan(msg.sender, height, time, keyHash);
        emit PlanCommitted(planHash, msg.sender, keyHash);
    }

    function submitRun(
        bytes32 manifestHash,
        bytes32 resultHash,
        Outcome outcome,
        bytes32 planHash,
        bytes calldata signature
    ) external returns (uint256 runId) {
        if (manifestHash == bytes32(0) || (outcome == Outcome.Completed && resultHash == bytes32(0))) {
            revert EmptyHash();
        }
        if (planHash != bytes32(0)) {
            Plan storage plan = plans[planHash];
            if (plan.author == address(0)) revert PlanNotFound();
            if (plan.author != msg.sender) revert PlanNotYours();
            if (plan.blockNumber >= block.number) revert PlanTooRecent();
        }

        bytes memory pubkey = _requireKey(msg.sender);
        _verify(pubkey, signature, expectedSubmitMessage(msg.sender, manifestHash, resultHash, outcome, planHash));

        nonces[msg.sender]++;
        runId = ++nextRunId;
        bytes32 prevHead = headOf[msg.sender];
        bytes32 newHead = keccak256(abi.encode(runId, manifestHash, resultHash, outcome, prevHead));
        bytes32 keyHash = keccak256(pubkey);
        {
            (uint64 height, uint64 time) = _blockStamp();
            runs[runId] =
                Run(msg.sender, height, time, outcome, manifestHash, resultHash, planHash, prevHead, keyHash, 0, 0);
        }
        headOf[msg.sender] = newHead;
        emit RunSubmitted(runId, msg.sender, outcome, manifestHash, resultHash, planHash, prevHead, newHead, keyHash);
    }

    function attest(uint256 runId, bool agrees, bytes32 replicaResultHash, bytes calldata signature) external {
        Run storage run = runs[runId];
        if (run.author == address(0)) revert NoSuchRun(runId);
        if (run.outcome != Outcome.Completed) revert RunNotCompleted();
        if (run.author == msg.sender) revert AuthorCannotAttest();
        if (attested[runId][msg.sender]) revert AlreadyAttested();
        if (replicaResultHash == bytes32(0)) revert EmptyHash();

        bytes memory pubkey = _requireKey(msg.sender);
        _verify(pubkey, signature, expectedAttestMessage(msg.sender, runId, agrees, replicaResultHash));

        nonces[msg.sender]++;
        attested[runId][msg.sender] = true;
        if (agrees) run.agrees++;
        else run.disagrees++;
        emit Attested(runId, msg.sender, agrees, replicaResultHash, keccak256(pubkey));
    }

    function expectedPlanMessage(address account, bytes32 planHash) public view returns (bytes memory) {
        return bytes(string.concat(_domain("plan", account), "|", _hex(abi.encodePacked(planHash))));
    }

    function expectedSubmitMessage(
        address account,
        bytes32 manifestHash,
        bytes32 resultHash,
        Outcome outcome,
        bytes32 planHash
    ) public view returns (bytes memory) {
        return bytes(
            string.concat(
                _domain("submit", account),
                "|",
                _hex(abi.encodePacked(manifestHash)),
                "|",
                _hex(abi.encodePacked(resultHash)),
                "|",
                _decimal(uint8(outcome)),
                "|",
                _hex(abi.encodePacked(planHash)),
                "|",
                _hex(abi.encodePacked(headOf[account]))
            )
        );
    }

    function expectedAttestMessage(address account, uint256 runId, bool agrees, bytes32 replicaResultHash)
        public
        view
        returns (bytes memory)
    {
        return bytes(
            string.concat(
                _domain("attest", account),
                "|",
                _decimal(runId),
                "|",
                agrees ? "1" : "0",
                "|",
                _hex(abi.encodePacked(replicaResultHash))
            )
        );
    }

    function getRun(uint256 runId) external view returns (Run memory run) {
        run = runs[runId];
        if (run.author == address(0)) revert NoSuchRun(runId);
    }

    function _blockStamp() private view returns (uint64 height, uint64 time) {
        // The fixed-width ABI needs a range check before narrowing chain metadata.
        // forge-lint: disable-next-line(block-timestamp)
        assert(block.number <= type(uint64).max && block.timestamp <= type(uint64).max);
        // forge-lint: disable-next-line(unsafe-typecast)
        height = uint64(block.number);
        // forge-lint: disable-next-line(unsafe-typecast)
        time = uint64(block.timestamp);
    }

    function _requireKey(address account) internal view returns (bytes memory) {
        (bool ok, bytes memory result) = KEY_STATUS.staticcall(abi.encodeCall(IQorePQC.pqcKeyStatus, (account)));
        if (!ok || result.length < 160) revert PrecompileUnavailable();
        (bool registered, uint8 algorithmId, bytes memory pubkey, bool proven) =
            abi.decode(result, (bool, uint8, bytes, bool));
        if (!registered) revert NotRegistered();
        if (algorithmId != 1) revert WrongAlgorithm(algorithmId);
        if (!proven) revert PossessionNotProven();
        return pubkey;
    }

    function _verify(bytes memory pubkey, bytes calldata signature, bytes memory message) internal view {
        if (signature.length != 4627) revert BadSignature();
        (bool ok, bytes memory result) =
            VERIFY.staticcall(abi.encodeCall(IQorePQC.pqcVerify, (pubkey, signature, message)));
        if (!ok || result.length != 32) revert PrecompileUnavailable();
        if (!abi.decode(result, (bool))) revert BadSignature();
    }

    function _domain(string memory action, address account) private view returns (string memory) {
        // UNVERIFIED with QoreX on diana. Variant B follows the documented string input.
        return string.concat(
            "qorechain-msg-v1|",
            chainId,
            "|shotlog-v1|",
            action,
            "|",
            _hex(abi.encodePacked(address(this))),
            "|",
            _hex(abi.encodePacked(account)),
            "|",
            _decimal(nonces[account])
        );
    }

    function _hex(bytes memory data) private pure returns (string memory) {
        bytes memory text = new bytes(2 + data.length * 2);
        text[0] = "0";
        text[1] = "x";
        for (uint256 i; i < data.length; i++) {
            uint8 value = uint8(data[i]);
            text[2 + i * 2] = HEX[value >> 4];
            text[3 + i * 2] = HEX[value & 15];
        }
        return string(text);
    }

    function _decimal(uint256 number) private pure returns (string memory) {
        if (number == 0) return "0";
        uint256 digits = 0;
        for (uint256 remaining = number; remaining != 0; remaining /= 10) digits++;
        bytes memory text = new bytes(digits);
        while (number != 0) {
            text[--digits] = HEX[number % 10];
            number /= 10;
        }
        return string(text);
    }
}
