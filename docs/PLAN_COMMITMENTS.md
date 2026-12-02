# Plan commitments

## Reading a Diana run

The run's `planHash` identifies the commitment on the ShotLog deployment that recorded the run. A zero hash means the author submitted the run without a plan reference. For other hashes, the app reads `plans(planHash)` on that deployment. It checks that the commitment belongs to the run author and that its block is earlier than the run's submission block.

The app checks the canonical manifest fingerprint against the ledger before using it for plan linkage. It then fingerprints the version 1 projection containing `circuitHash`, `backend`, `shots`, `software`, and `compilation`. It uses the same sorted-key JSON and Keccak-256 as plan creation. Result fields, seed, calibration, job ID, timestamps, and evidence stay in the manifest and outside the plan projection.

The run page reports verified linkage when both checks pass. It reports a mismatch for a different owner, incorrect block order, or different projected plan fingerprint. It reports unavailable linkage when the chain lookup, referenced commitment, or matching manifest with valid plan fields is unavailable. The original ledger entry and independent file checks remain accessible. In the browser submit flow, authors can attach a plan only when its fingerprint matches the circuit and settings they are submitting.

The block difference measures the time between recording the commitment and submitting the run in ledger blocks. A matching plan links the committed fingerprint to the submitted manifest. Claims about when or where the experiment ran, the accuracy of its results, and its reproducibility require independent evidence.

## Author-scoped commitments in a future deployment

The current `plans(planHash)` mapping has one slot per fingerprint. Two authors who independently plan the same circuit and settings produce the same fingerprint and share that slot. Only the author on that commitment can reference it. Changing the scope requires a separately reviewed contract version and deployment.

- Store new commitments by `(author, planHash)`. Derive `author` from the authenticated transaction sender. Two authors could then commit the same fingerprint independently while their individual commitments remain immutable. A run resolves its plan through its own author's slot and requires the commitment to precede the run's submission block.
- Keep the existing plan projection if its schema stays the same. Use a new contract message version and bind signatures to the chain, deployment, author, nonce, and action data. Give new commitment and run events distinct versioned names, and index the author and plan fingerprint in the commitment event. Document the author-scoped getter and the version-specific event and signature formats before deployment.
- Resolve run references by chain, deployment address, and run ID. Existing links continue to resolve on Diana's legacy deployment through `getRun` and `plans(planHash)`. A new deployment uses its own ABI, events, and author-scoped getter. The reader never substitutes a commitment from another deployment or another author. Preserve legacy run IDs, author history, attestation counts, contract addresses, and evidence links.
- If an author wants to use the same settings on the new deployment, the author creates a fresh commitment there. Its block is the new commitment block. Legacy records keep their original timestamps and remain verifiable through their original deployment.

The test-only namespace model records equivalent settings at separate blocks for two authors. The legacy test checks that earlier commitments still serve later records from their author. A future contract revision needs integration tests for the actual author-scoped getter, run binding, legacy routes, and versioned signing and event formats. [Solidity tests](../test/ShotLog.t.sol).
