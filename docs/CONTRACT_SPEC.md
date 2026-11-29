# Contract specification (v2 design)

Reference design for `contracts/ShotLog.sol`. The contract uses Variant B. The installed-wallet verification in T-02 is pending.

The ABI below is final for v1. Do not add functions later without a redeploy decision in docs/DECISIONS.md. Features that cost UI time (plan commit) are in the contract now so the contract is deployed once.

## Files

- `contracts/IQorePQC.sol`, `contracts/ShotLog.sol`
- `test/mocks/MockPQCVerify.sol`, `test/mocks/MockPQCKeyStatus.sol` (named as mocks, placed with `vm.etch`)

## Interface

```solidity
// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IQorePQC {
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external view returns (bool);

    function pqcKeyStatus(address account)
        external view returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven);
}
```

- Precompile addresses end in `0a01` (verify) and `0a02` (key status). Full 20-byte values come from docs/API_CONTRACTS.md. Write them lowercase.
- `@qorechain/evm` 0.14.0 types list three returns for `pqcKeyStatus`. The chain returns four.
- Inactive precompiles return empty data, which makes decoding revert. Catch it and revert `PrecompileUnavailable`.
- Sign deterministically throughout ShotLog so the test vectors can be reproduced.

## State

```solidity
enum Outcome { Completed, Failed, Aborted }

struct Run {
    address author;
    uint64 blockNumber;
    uint64 timestamp;
    Outcome outcome;
    bytes32 manifestHash;
    bytes32 resultHash;     // zero allowed only when outcome is not Completed
    bytes32 planHash;       // zero if no plan was committed
    bytes32 prevHead;       // author's chain head before this run
    bytes32 keyHash;        // keccak256 of the pubkey that signed
    uint32 agrees;
    uint32 disagrees;
}

struct Plan { address author; uint64 blockNumber; uint64 timestamp; bytes32 keyHash; }

string public chainId;                                   // Cosmos chain ID set in constructor
uint256 public nextRunId;                                // last assigned run ID, 0 before the first run
mapping(uint256 => Run) public runs;
mapping(bytes32 => Plan) public plans;
mapping(address => bytes32) public headOf;               // author's hash chain head
mapping(address => uint256) public nonces;               // shared by all three actions
mapping(uint256 => mapping(address => bool)) public attested;
```

After each run, `headOf[author] = keccak256(abi.encode(runId, manifestHash, resultHash, outcome, prevHead))`. Readers can recompute the chain from events and compare it with the on-chain head to detect missing or reordered submissions in a displayed history. Runs never submitted leave no trace. The signed message includes the author's head, so a signature for a stale head fails verification.

## Errors and events

```solidity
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
error PlanTooRecent();       // plan must be committed in an earlier block than the run

event PlanCommitted(bytes32 indexed planHash, address indexed author, bytes32 keyHash);
event RunSubmitted(uint256 indexed runId, address indexed author, Outcome outcome, bytes32 manifestHash, bytes32 resultHash, bytes32 planHash, bytes32 prevHead, bytes32 newHead, bytes32 keyHash);
event Attested(uint256 indexed runId, address indexed attester, bool agrees, bytes32 replicaResultHash, bytes32 keyHash);
```

## Functions

Deploy with the Cosmos chain ID string `"qorechain-diana"` as the constructor argument. It sets `chainId` for the signing prefix. A different value produces different message bytes and makes the intended diana signatures fail. The outer EVM transaction uses chain ID `9800`.

```solidity
function commitPlan(bytes32 planHash, bytes calldata signature) external;
function submitRun(bytes32 manifestHash, bytes32 resultHash, Outcome outcome, bytes32 planHash, bytes calldata signature) external returns (uint256 runId);
function attest(uint256 runId, bool agrees, bytes32 replicaResultHash, bytes calldata signature) external;

function expectedPlanMessage(address account, bytes32 planHash) external view returns (bytes memory);
function expectedSubmitMessage(address account, bytes32 manifestHash, bytes32 resultHash, Outcome outcome, bytes32 planHash) external view returns (bytes memory);
function expectedAttestMessage(address account, uint256 runId, bool agrees, bytes32 replicaResultHash) external view returns (bytes memory);
function getRun(uint256 runId) external view returns (Run memory);
```

Order inside every action: cheap checks, key checks, build message, verify, then effects and event.

commitPlan: `planHash != 0`, `plans[planHash].author == 0` else `PlanExists`, key check, verify, nonce++, store, emit.

submitRun:
1. `manifestHash != 0`; if `outcome == Completed` then `resultHash != 0`. Else `EmptyHash`.
2. If `planHash != 0`: plan must exist (`PlanNotFound`), belong to the sender (`PlanNotYours`), and have `blockNumber < block.number` (`PlanTooRecent`).
3. Key check, build message with current nonce and current `headOf[sender]`, verify.
4. nonce++, `runId = ++nextRunId`, store run with `prevHead`, compute `newHead`, set `headOf`, emit.

attest: run exists, `outcome == Completed` (`RunNotCompleted`), sender is not the author, not already attested, `replicaResultHash != 0`, key check, verify, nonce++, mark attested, count, emit.

## Message format

QoreX signs `"qorechain-msg-v1|" + chainId + "|" + data`. Data is 1 to 4096 bytes and must not start with `qorechain-`. UNVERIFIED: bytes or text data. Research suggests pqcVerify takes pure ML-DSA-87 with an empty context over the raw message, so the contract passes the same prefixed bytes.

`expectedPlanMessage`, `expectedSubmitMessage` and `expectedAttestMessage` each return the complete verifier bytes, including the UTF-8 prefix `qorechain-msg-v1|qorechain-diana|` on this deployment. Pass only the inner `data` to QoreX `signArbitrary`. See D-19 in [DECISIONS.md](DECISIONS.md).

Variant A uses raw bytes:

```
plan   = "shotlog-v1" || 0x03 || contract(20) || account(20) || nonce(32) || planHash(32)
submit = "shotlog-v1" || 0x01 || contract(20) || account(20) || nonce(32) || manifestHash(32) || resultHash(32) || outcome(1) || planHash(32) || prevHead(32)
attest = "shotlog-v1" || 0x02 || contract(20) || account(20) || nonce(32) || runId(32) || agrees(1) || replicaResultHash(32)
```

Variant B serializes the same fields as ASCII joined with `|`. Use lowercase `0x`-prefixed addresses and hashes, decimal integers without leading zeros, and action names `plan`, `submit`, `attest`. Use `1` for agreement and `0` for disagreement. The outcome values are `0` Completed, `1` Failed and `2` Aborted. See D-12 in [DECISIONS.md](DECISIONS.md).

| Field | Why |
|---|---|
| `shotlog-v1` | domain separation and versioning |
| action | a signature for one action cannot be used for another |
| contract | valid on one deployment only |
| chain id (outer prefix) | no replay on another network |
| account | a key's signature cannot be submitted by another account |
| nonce | one use per signature, old signatures die |
| prevHead | signature binds the author's log position |
| outcome, planHash, hashes | what is signed |

## Helpers

```solidity
function _requireKey(address who) internal view returns (bytes memory pubkey) { /* staticcall pqcKeyStatus, decode 4 values,
    revert NotRegistered, WrongAlgorithm(alg), PossessionNotProven; empty return => PrecompileUnavailable */ }

function _verify(bytes memory pubkey, bytes calldata sig, bytes memory message) internal view { /* staticcall pqcVerify,
    empty return => PrecompileUnavailable, false => BadSignature */ }
```

All signature checks go through `_verify` so a different verifier can replace it in one place.

## Invariants (all must have Foundry invariant tests)

1. A run or plan exists only if a valid signature from the sender's registered key was checked in the same transaction.
2. `nonces[a]` only increases, by exactly one per successful action by `a`.
3. For every run, `agrees + disagrees` equals the count of accounts with `attested == true`.
4. Run ids are 1..nextRunId, never reused or edited.
5. `headOf[a]` always equals the chain recomputed from the author's runs in order.
6. A plan is never overwritten.
7. The contract balance is always zero and it has no payable function.

## Gas and size

Record gas for all three actions with real signatures on diana. The 4,627-byte signature is calldata, so expect the precompile plus calldata to dominate. No signature is stored on chain. Postmark deployed a larger contract for 3,389,585 gas as a rough ceiling.

## Not in the contract, on purpose

Owner, pause, upgrade, fees, tokens, deletion, editing, signature storage, raw data. Mistakes are fixed by a new run, not by editing an old one.
