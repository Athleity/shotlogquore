# Plan commitments

## Reading a Diana run

The run's `planHash` identifies the commitment on the ShotLog deployment that recorded the run. A zero hash means the author submitted the run without a plan reference. For other hashes, the app reads `plans(planHash)` on that deployment. It checks that the commitment belongs to the run author and that its block is earlier than the run's submission block.

The app checks the canonical manifest fingerprint against the ledger before using it for plan linkage. It then fingerprints the version 1 projection containing `circuitHash`, `backend`, `shots`, `software`, and `compilation`. It uses the same sorted-key JSON and Keccak-256 as plan creation. Result fields, seed, calibration, job ID, timestamps, and evidence stay in the manifest and outside the plan projection.

The run page reports verified linkage when both checks pass. It reports a mismatch for a different owner, incorrect block order, or different projected plan fingerprint. It reports unavailable linkage when the chain lookup, referenced commitment, or matching manifest with valid plan fields is unavailable. The original ledger entry and independent file checks remain accessible. In the browser submit flow, authors can attach a plan only when its fingerprint matches the circuit and settings they are submitting.

The block difference measures the time between recording the commitment and submitting the run in ledger blocks. A matching plan links the committed fingerprint to the submitted manifest. Claims about when or where the experiment ran, the accuracy of its results, and its reproducibility require independent evidence.

## Proposed v2 contract

**Status.** This is a candidate for a separate Diana deployment named `ShotLogV2`. Implementation, ABI approval, security sign-off and deployment are pending. Diana v1 has one immutable commitment slot per plan fingerprint. When two authors plan identical settings, only the first can attach the commitment.

### Commitment and run binding

Keep the version 1 plan projection and canonical JSON described above. Two authors with identical plans should compute the same fingerprint. Use a nested mapping keyed by author and fingerprint. Its proposed public getter is `plans(address author, bytes32 planHash) returns (address, uint64, uint64, bytes32)`. The returned fields are the recorded author, commitment block, timestamp and registered key fingerprint. An unused slot returns the zero tuple.

Keep the existing write signatures for `commitPlan`, `submitRun` and `attest` on the new address. In `commitPlan`, derive the author from `msg.sender`, reject a zero fingerprint with `EmptyHash`, and reject a second commitment to the same slot with `PlanExists`. Check the sender’s registered, possession-proven ML-DSA-87 key and verify the signature before storing the commitment. Each successful action advances that sender’s deployment-local nonce once.

In `submitRun`, a zero plan hash omits the link. Otherwise read this contract’s slot for `(msg.sender, planHash)`. An empty slot reverts with `PlanNotFound`, including when another author has committed the same hash. A commitment at or after the submission block reverts with `PlanTooRecent`. This lookup removes the need for v1’s `PlanNotYours` branch in v2. The run keeps its author and plan hash. Readers resolve that pair on the contract that emitted the submission. As in v1, the signed submit message includes the plan hash. The author head remains `keccak256(abi.encode(runId, manifestHash, resultHash, outcome, prevHead))`. Checking plan linkage still requires the commitment and the matching manifest.

### Signed bytes and receipt events

Use the current QoreX envelope. QoreX receives the inner UTF-8 text and the contract verifies the full UTF-8 message `qorechain-msg-v1|qorechain-diana|<inner>`. Join the following fields with literal pipes, without whitespace. Addresses and hashes are full-width lowercase hex with a leading `0x`. Integers are unsigned decimal without leading zeros. Use the deployment address, the signing account, and that account’s current ShotLog nonce on this deployment.

```text
shotlog-v2|plan|contract|account|nonce|planHash
shotlog-v2|submit|contract|account|nonce|manifestHash|resultHash|outcome|planHash|prevHead
shotlog-v2|attest|contract|account|nonce|runId|agrees|replicaResultHash
```

Outcome uses the v1 values 0, 1 and 2. Agreement uses 1 for agree and 0 for disagree. Use the previous head of the submitting author on this deployment. The proposed `expectedPlanMessage`, `expectedSubmitMessage` and `expectedAttestMessage` views keep their v1 input lists and return the full, prefixed v2 bytes.

The candidate ABI uses these event names, field order and indexed fields. The outcome enum has ABI type `uint8`.

```solidity
event PlanCommittedV2(bytes32 indexed planHash, address indexed author, bytes32 keyHash);
event RunSubmittedV2(uint256 indexed runId, address indexed author, uint8 outcome,
    bytes32 manifestHash, bytes32 resultHash, bytes32 planHash,
    bytes32 prevHead, bytes32 newHead, bytes32 keyHash);
event AttestedV2(uint256 indexed runId, address indexed attester, bool agrees,
    bytes32 replicaResultHash, bytes32 keyHash);
```

### Coexistence and migration

Use a reviewed deployment registry keyed by EVM chain ID and contract address. Each entry supplies its deployment block, ABI, signing domain and event decoder. Existing unqualified run and verification URLs continue to select Diana v1. Candidate v2 links use `/deployments/9800/<contract>/run/<idOrTxHash>` and `/deployments/9800/<contract>/verify/<idOrTxHash>`. Unknown deployments produce an unavailable state. Resolve receipts against the requested contract and filter logs by its address. Use its three event types to reconstruct historical nonces and author heads, including earlier actions in the same block.

V1 run IDs, signatures, commitments, history and attestations remain available at their original deployment. V2 begins with its own counters, author heads and plan slots. An author can make a fresh v2 commitment to the same plan and use it after its new commitment block. A v1 commitment block does not establish priority on v2.

### Acceptance before a v2 release

- Exercise a real candidate contract in Foundry. Two accounts commit the same fingerprint in separate blocks and attach their respective commitments. Cover duplicate own commitment, missing own slot with another author’s matching slot, same-block rejection, zero plan hash on submission, and reuse in later runs. Check getter fields, immutable commitment blocks, reverted state, nonces, heads and emitted topics.
- Add shared fixed Solidity and TypeScript fixtures for all three inner messages, full prefixed bytes and event topics. Compare the contract views and browser and CLI builders byte for byte. Verify that changing just the application domain invalidates each signature, then test wrong deployment, signer, nonce and stale submit head separately.
- Exercise v1 and v2 readers with overlapping run IDs and plan hashes. Check old URLs, qualified URLs, wrong-contract receipts, per-author lookup, matching and mismatching manifest projections, and historical nonce reconstruction across plan, submit and attest events. Keep v1 fixtures and verification tests passing.
- Require independent contract and client review, agreement on the ABI and fixture outputs, and a separate authorized Diana deployment. Before enabling browser writes, record the deployment address, block and bytecode verification, and confirm a v2 signing and receipt round trip on Diana with QoreX.

The current Foundry suite covers the v1 limitation and a test-only author namespace model. The acceptance tests above require the v2 implementation. [Solidity tests](../test/ShotLog.t.sol), [v1 signing format](../app/src/lib/message.ts), [historical verifier](../app/src/lib/publicVerification.ts).
