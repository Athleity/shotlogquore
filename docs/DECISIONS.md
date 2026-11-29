# Decisions

| # | Decision | Why | Alternative left out |
|---|---|---|---|
| D-1 | 28 November 2026. Continue with ShotLog (Plan A). | The team asked to start building. T-00 verified deterministic ML-DSA-87 messages against the diana precompile. The browser sender still needs the D-11 test. | Entropy ledger, forecast ledger, calibration anchor, algorithm sunset registry |
| D-2 | Foundry over Hardhat | Faster tests, fuzz and invariants built in, reference projects use it | Hardhat |
| D-3 | Verify against the key from `pqcKeyStatus(msg.sender)` | The caller cannot supply a different key | Caller-supplied pubkey |
| D-4 | Require possessionProven | Registration does not require proof, so a key could be someone else's | Trust registration |
| D-5 | One nonce per account across all three actions | Prevents reuse of a signature after the account records a plan, run or attestation | Separate nonces |
| D-6 | Store hashes only, no signature on chain | Signature is 4,627 bytes, storage would be costly, the transaction calldata keeps it on chain history anyway | Store signatures |
| D-7 | No owner or admin | Nothing to attack, simpler audit | Pausable |
| D-8 | Replication by verdict plus replica hash, not by equal counts | Shot noise makes real hardware counts differ | Hash equality |
| D-9 | Seed optional, not required in the manifest | Provenance research says the sampler seed does not change the outcome law | Required seed |
| D-10 | No backend | Fewer parts, nothing to host | Indexer |
| D-11 | Browser sender pending T-00, Saturday 28 November at 18:00 IST. The current rule is QoreX only. | Decide from a testnet send under a scoped window. Record the sender, result and reason in this row and update `AGENTS.md` in the same ticket. | A proven separate EVM wallet may send from the same account only if the team approves it at the gate. Script mode provides chain evidence. T-08 requires a real UI send. |
| D-12 | 28 November 2026. Implement Variant B (ASCII). UNVERIFIED with an installed QoreX wallet. | The documented `signArbitrary` example takes a string. The browser compares its full prefixed bytes with the deployed view and verifies the returned signature before sending. T-02 records the installed wallet result. | Variant A (raw bytes) |
| D-13 | Author hash chain in the contract | Detects omissions and reordering in the sequence of submitted records with one storage slot per author. Runs never submitted leave no trace. | Per-run only records |
| D-14 | Outcome field (Completed, Failed, Aborted) | Failed runs are part of honest science, the nonrepudiation paper lists selective reporting as open | Completed only |
| D-15 | `commitPlan` in the v1 contract and the app | An earlier plan can be linked to a run from the same author. The reviewer verifies the two receipts. | Add later with redeploy |
| D-16 | Agreement rule from the Weissman bound plus chi-square, in the app | Hardware counts are noisy, so equality is meaningless, and a stated rule is testable | Hash equality, fixed thresholds |
| D-17 | No floats in the manifest | Float serialization differs across languages and would break hash equality | Floats as JSON numbers |
| D-18 | Deterministic signatures only | Keeps message and test vectors reproducible. The current signing guide corrected the older hedged-signature rejection claim. [Signing guide](https://docs.qorechain.io/developer-guide/post-quantum-signing/#deterministic-signing-default). | Hedged signing |
| D-19 | 27 November 2026. Each `expected*Message` view returns the exact bytes passed to `pqcVerify`, including the QoreSign prefix built with the constructor's Cosmos chain ID `qorechain-diana`. | Solidity, TypeScript and the deployed views can compare the same full bytes for all three actions. Sending the wallet its inner payload keeps the prefix applied once. | Views returning only the wallet payload |
| D-20 | 28 November 2026. Include `error-log` as a manifest result kind for failed or aborted attempts. | Reviewers can check the error log fingerprint under the same on-chain ABI. | Leave incomplete attempts without supporting evidence |

Add a row whenever a decision changes, with the date.

## Ideas considered and left out

| Idea | Why not |
|---|---|
| Zero-knowledge proof that a simulation produced the counts | Not feasible in six days, and the chain has no verifier we could confirm |
| Merkle root over raw shots with inclusion proofs | Nice, but counts hash already fixes the data and the proofs add UI and test work |
| Multi-signer or federated attesters with thresholds | Two-account attest already shows the idea, thresholds add contract risk |
| Token rewards for replication | Out of scope, adds value-handling risk, no payments allowed in scope |
| IPFS or other storage | A backend or extra service, hashes plus files shared by the author are enough |
| Certified randomness or proof of quantumness checks | Research problems, not a build-week feature. Mentioned as future work only |
| ML-KEM encrypted private runs (QoreSeal style) | Different project, scope creep |
