# ShotLog production requirements

Reviewed 2 December 2026. This PRD defines the requirements and evidence for a later production launch. The current deployment is a Diana testnet release candidate. [Diana release checklist](RELEASE_CHECKLIST.md).

This document is for the project lead, engineers, QA, security reviewers, and operators. [Hosted Diana app](https://shotlogquore.vercel.app/), [source repository](https://github.com/AyushPaul26/shotlogquore), [testnet PRD](PRD.md).

---

## 1. Executive Summary

ShotLog is a quantum experiment provenance and verification platform designed to create tamper-evident records of quantum computing experiments.

It lets experiment authors submit signed fingerprints with on-chain run metadata. Circuit, result, and manifest files are processed locally and can be shared off chain. Each submission becomes part of an author-specific history. Independent participants can reproduce an experiment and submit attestations indicating whether their results agree or disagree with the original submission.

The platform uses QoreChain's post-quantum cryptographic infrastructure, including ML-DSA-87 signing and verification, to authenticate experiment submissions and attestations.

The objective is to make experiment records independently verifiable, historically traceable, and resistant to unauthorized modification.

### Product vision

1. Create and manage quantum experiment records.
2. Select local circuits, results, and supporting metadata.
3. Cryptographically authenticate experiment submissions.
4. Store tamper-evident experiment fingerprints on-chain.
5. Verify submitted files against recorded fingerprints.
6. Reproduce experiments independently.
7. Submit independent agreement or disagreement attestations.
8. Inspect experiment history and verification status.
9. Export records for research, audits, and reproducibility workflows.

Each feature needs production acceptance evidence from supported infrastructure, realistic conditions, and documented failure handling.

---

## 2. Current Project Status

The baseline below records the reviewed Diana implementation. The master audit tracks subsequent remediation and verification. Production sign-off follows the criteria in section 18. [Master audit](MASTER_AUDIT.md).

### 2.1 Implemented

- Solidity ShotLog smart contract.
- Experiment run submission.
- Completed, failed, and aborted run outcomes.
- Manifest and result hashes.
- Author-specific history chaining.
- Previous-head tracking.
- Plan commitment support.
- Nonce-based signature message construction.
- ML-DSA-87 key registration and proof-of-possession checks through QoreChain precompiles.
- Signature verification calls through the QoreChain verification precompile.
- Independent attestation logic.
- Prevention of authors attesting to their own runs.
- Prevention of duplicate attestations by the same account.
- Agreement and disagreement counters.
- React/Vite frontend.
- Wallet connection.
- Experiment submission and history pages.
- Run detail pages.
- File fingerprint comparison in the frontend.
- Diana testnet contract deployment.
- Deployment record in the repository.
- Vercel deployment and SPA route configuration.
- Frontend unit tests.
- Solidity unit tests using mocked PQC precompiles.

### 2.2 Existing verification results

The review reran the local builds and suites at `46a508b`. The [Diana evidence log](evidence/README.md) and [PR checks](https://github.com/AyushPaul26/shotlogquore/pull/1/checks) record the integration and CI results.

| Verification | Result |
|---|---:|
| Frontend unit tests | 124 passed |
| Solidity unit and spike tests | 30 contract tests and 4 spike tests passed |
| Frontend production build | Passed |
| Solidity compilation | Passed |
| Solidity test compilation | Passed |
| GitHub pull request checks | App and contracts jobs passed on the reviewed release revision |
| Testnet run submissions | 2 confirmed historical submissions. Both signatures were independently checked against the registered key and deployed signing view. |
| Public Vercel deployment | Live |

### 2.3 Known limitations that must be addressed

1. The Solidity unit tests use a mock PQC verifier that checks a test digest and signature length. Real ML-DSA-87 verification uses the Diana precompile.
2. Both historical Diana signatures verify against their registered keys and the deployed precompile. A fresh QoreX signing, scoped-window approval, and send still needs an end-to-end receipt.
3. The smart contract contains a comment explicitly marking the message-domain variant as unverified with QoreX on Diana. This must be resolved through documented compatibility testing.
4. The current Hadamard example uses Node.js random 50/50 sampling. It is not proof of execution by a quantum simulator or quantum hardware.
5. Independent replication must be demonstrated by another eligible account performing a genuine independent execution and attesting to the result.
6. A testnet deployment does not establish mainnet readiness.
7. The Diana deployment uses a global plan commitment key. Independent preregistration of identical settings needs a versioned contract revision. The security review records browser, artifact and dependency fixes. Independent sign-off, production load, recovery and operations still require evidence. [Migration proposal](PLAN_COMMITMENTS.md), [security review](SECURITY_REVIEW.md).

---

## 3. Product Goals

### Primary goals

- Provide reliable, tamper-evident experiment provenance.
- Authenticate authors and independent attesters.
- Ensure that stored fingerprints correspond to submitted experiment artifacts.
- Preserve a verifiable history of experiment submissions.
- Support independent replication and transparent disagreement.
- Make the platform usable by researchers without requiring them to understand blockchain internals.
- Provide reliable operation, error reporting, and recovery procedures.
- Use post-quantum cryptographic infrastructure correctly and verifiably.

### Non-goals for the initial production release

- Executing quantum circuits directly on quantum hardware.
- Guaranteeing that an experiment's scientific conclusions are correct.
- Guaranteeing that a submitted result is genuine merely because it has a blockchain transaction.
- Automatically proving that a researcher performed the experiment.
- Treating an author's own confirmation as independent replication.
- Treating simulated, randomly generated, or illustrative results as hardware-generated results.
- Supporting every quantum SDK, backend, file format, or blockchain network without explicit integration work.

---

## 4. User Roles and Permissions

### 4.1 Researcher / Experiment Author

**Permissions**

- Connect a supported wallet.
- Verify cryptographic registration status.
- Create experiment submissions.
- Upload circuit and result files.
- Provide experiment metadata.
- Submit a signed experiment record.
- View personal experiment history.
- View transaction and block information.
- Verify downloaded artifacts against recorded hashes.

**Restrictions**

- Modify an already confirmed on-chain record.
- Attest independently to their own experiment.
- Replace a previous submission without creating a new record.

### 4.2 Independent Replicator

**Permissions**

- View public experiment records.
- Download permitted experiment artifacts.
- Independently execute or reproduce an experiment.
- Submit a signed agreement or disagreement attestation.
- Provide the fingerprint of their independently produced result.
- View their attestation history.

Must not be treated as independent if using the same author identity for the same run.

### 4.3 Public Viewer

**Permissions**

- Browse public experiment records.
- Inspect experiment metadata and fingerprints.
- View transaction details and author history.
- Verify artifact integrity.
- View attestation totals and statuses.

### 4.4 Administrator / Maintainer

**Permissions**

- Manage application configuration and operational infrastructure.
- Monitor network connectivity and application health.
- Manage release procedures.
- Investigate reported issues.
- Maintain documentation and supported integration versions.

Administrative privileges must not permit silently rewriting confirmed experiment records.

---

## 5. Functional Requirements

### 5.1 Wallet and Identity Integration

**FR-001**

The platform must support secure wallet connection and account identification.

**Required behavior**

- Connect and disconnect the supported QoreX wallet.
- Display the connected EVM address.
- Display the corresponding QoreChain account where available.
- Detect the selected network.
- Verify that the wallet is connected to the intended network.
- Detect whether the account has a registered ML-DSA-87 key.
- Detect whether proof of possession has been completed.
- Explain missing registration or proof-of-possession requirements.
- Verify a live EVM window scoped to the ShotLog deployment and a sufficient fee budget before sending. Stop the send when scope cannot be confirmed.
- Handle rejected signatures, disconnected wallets, expired sessions, and network changes.
- Never request a wallet recovery phrase or private key from the user.

**Acceptance criteria**

- An unsupported network prevents submission and displays a clear explanation.
- A disconnected wallet cannot submit transactions.
- An account without a registered supported key receives an actionable error.
- A failed or rejected wallet signature does not create a false success state.
- The application never exposes private signing material.

### 5.2 Cryptographic Signing and Verification

**FR-002**

All protected actions must use the supported QoreChain ML-DSA-87 signing and verification mechanism.

**Required behavior**

- Verify key registration.
- Verify the expected algorithm identifier.
- Verify proof of possession.
- Construct canonical signing messages.
- Include chain identity, contract address, account identity, action, and nonce in the signing domain.
- Verify the exact message expected by the contract.
- Reject malformed signatures.
- Reject incorrect signature lengths.
- Reject signatures generated for another account, contract, network, action, or nonce.
- Prevent replay of previously accepted signatures.

**Engineering verification**

- Validate the complete message format against the official QoreChain documentation and real QoreX wallet behavior.
- Confirm byte encoding, hexadecimal formatting, decimal formatting, delimiters, and field order.
- Verify the exact signature format and expected length.
- Perform real end-to-end tests against the Diana precompiles.
- Document all supported algorithm identifiers and precompile interfaces.
- Verify behavior when a precompile is unavailable or returns malformed data.

**Acceptance criteria**

- Real ML-DSA-87 signatures generated through the supported wallet pass on-chain verification.
- Incorrect signatures fail.
- Signatures from stale nonces fail.
- Signatures from another chain or contract fail.
- No production feature relies on the test-only mock verifier.
- Cryptographic compatibility tests are reproducible and documented.

### 5.3 Experiment Creation and Submission

**FR-003**

Researchers must be able to submit a complete experiment record.

**Required fields**

- Experiment name.
- Description.
- Experiment outcome.
- Circuit file.
- Result file.
- Provider.
- Backend name.
- Backend type.
- Number of shots.
- SDK or software name.
- Software version.
- Relevant execution metadata.
- Optional plan fingerprint.
- Appropriate notes.
- Experiment execution classification.

**Execution classifications**

- Quantum hardware.
- Quantum simulator.
- Classical demonstration or custom sampler.
- Other explicitly identified execution environment.

**Required validation**

- Reject missing mandatory fields.
- Reject invalid or unsupported files.
- Enforce configurable file-size limits.
- Validate file content types and formats.
- Validate numeric fields such as shot count.
- Prevent misleading backend classifications.
- Display the final submission details before wallet signing.
- Clearly show the destination network and contract.
- Prevent duplicate submission caused by repeated clicks or network retries.

**Acceptance criteria**

- Valid submissions are recorded once.
- Invalid submissions are rejected before transaction signing wherever possible.
- The UI displays pending, confirmed, and failed transaction states accurately.
- A failed transaction is never presented as confirmed.
- The confirmed record can be retrieved using its run ID.

### 5.4 Experiment Fingerprinting and Canonicalization

**FR-004**

The platform must create deterministic cryptographic fingerprints for experiment manifests and results.

**Required behavior**

- Define a canonical representation of experiment metadata.
- Define exact byte-level canonicalization rules.
- Define how JSON objects, arrays, numbers, strings, and optional values are handled.
- Validate the JSON input before canonicalization. Reject duplicate decoded object keys and number tokens outside the documented lossless representation.
- Bound artifact size and input complexity before expensive reads or canonicalization.
- Define file hashing behavior.
- Use a documented cryptographic hash algorithm.
- Ensure browser and contract-facing implementations agree.
- Detect file modification.
- Detect missing files.
- Detect mismatched manifest and result files.
- Preserve fingerprints across supported browsers and environments.

**Acceptance criteria**

- The same artifact produces the same fingerprint across supported environments.
- Any meaningful content modification produces a different fingerprint.
- The frontend and independent verification tooling produce identical fingerprints.
- Canonicalization rules are versioned.
- Older records remain verifiable after future canonicalization changes.

### 5.5 On-chain Run Records

**FR-005**

The smart contract must maintain an immutable record for each submitted run.

**Required fields**

- Run ID.
- Author address.
- Block number.
- Timestamp.
- Outcome.
- Manifest hash.
- Result hash.
- Plan hash, if provided.
- Previous author-history head.
- Signing-key fingerprint.
- Agreement count.
- Disagreement count.

**Required behavior**

- Assign unique run IDs.
- Reject empty manifest hashes.
- Reject empty result hashes for completed runs.
- Permit appropriate zero-result handling for failed and aborted runs.
- Update the author's history head.
- Emit a complete run-submission event.
- Expose run data through reliable read functions.
- Reject unknown run IDs.
- Preserve historical records.

**Acceptance criteria**

- Every successful submission has a unique run ID.
- The event and stored run data agree.
- The history head is updated correctly.
- Records cannot be silently edited or deleted.
- Independent clients can reconstruct the author's run history.

### 5.6 Author History and Chain Integrity

**FR-006**

Each author must have a verifiable sequence of experiment records.

**Required behavior**

- Calculate each new history head from the run data and previous head.
- Store the previous head in each record.
- Display the sequence in chronological order.
- Verify that a displayed sequence matches on-chain history.
- Detect omitted, reordered, or inconsistent submitted records when checked against the on-chain head. Experiments that were never submitted leave no on-chain record.

**Acceptance criteria**

- The first record has the expected empty previous head.
- Each subsequent record references the previous accepted head.
- A client can independently recompute and verify the chain.
- A history inconsistency is clearly reported.

### 5.7 Experiment Plans

**FR-007**

The platform must support optional experiment-plan commitments.

**Required behavior**

- Generate a plan fingerprint.
- Require a valid author signature.
- Verify the author's registered ML-DSA-87 key.
- Store the plan commitment.
- Prevent duplicate commitments for the same author and allow different authors to commit equivalent plans independently.
- Ensure only the plan author can use the commitment.
- Enforce the required separation between plan commitment and run submission blocks.
- Record the plan fingerprint in the submitted run.
- Compare the verified manifest's plan fields against the stored commitment. Report a match, mismatch, or unavailable state and describe the plan block relative to run submission.

**Acceptance criteria**

- Each author can commit the same plan settings independently and use only their own commitment.
- A plan cannot be used in the same block when the contract requires a later block.
- A plan commitment cannot be silently changed.
- Invalid or missing plans are rejected with understandable errors.

### 5.8 Independent Replication and Attestation

**FR-008**

Independent participants must be able to attest to completed experiment records.

**Required behavior**

- Display the experiment's circuit, metadata, and available result artifacts.
- Explain how to reproduce the experiment.
- Allow a replicator to submit an independently generated result fingerprint.
- Support agreement and disagreement outcomes.
- Require an eligible registered ML-DSA-87 key.
- Verify the attester's signature.
- Prevent the original author from attesting to their own run.
- Prevent the same account from attesting to the same run more than once.
- Maintain agreement and disagreement counts.
- Emit an attestation event.

An agreement attestation records the independent participant's stated verdict against the specified comparison criteria. Scientific assessment requires the execution evidence and comparison method.

**Acceptance criteria**

- The author cannot attest to their own run.
- A participant cannot attest twice to the same run.
- A failed or aborted run cannot receive a replication attestation if the contract restricts attestation to completed runs.
- The submitted replica fingerprint is stored or emitted in a verifiable form.
- A disagreement is recorded transparently and is not discarded.
- The UI distinguishes author submission from independent attestation.
- The application never fabricates replication results.

### 5.9 Run Detail and Artifact Verification

**FR-009**

Every run must have a publicly accessible detail page.

**Required information**

- Run ID.
- Author.
- Network.
- Contract address.
- Transaction hash.
- Block number.
- Timestamp.
- Outcome.
- Manifest fingerprint.
- Result fingerprint.
- Previous history head.
- Signing-key fingerprint.
- Attestation counts.
- Artifact availability.
- Artifact verification status.

**Required behavior**

- Upload or select local artifacts for verification.
- Recompute fingerprints locally.
- Compare calculated fingerprints with on-chain values.
- Display match, mismatch, or unavailable status.
- Explain exactly which artifact failed verification.
- Allow public inspection without requiring a wallet where possible.

**Acceptance criteria**

- A matching file is reported as matching.
- A modified file is reported as mismatching.
- Missing files produce an unavailable status.
- Verification results can be independently reproduced.

### 5.10 Experiment History

**FR-010**

The application must provide useful experiment discovery and history functionality.

**Required behavior**

- View an author's submitted runs.
- View run status and timestamps.
- Navigate between run details.
- Display transaction confirmation information.
- Display previous and current history heads.
- Display attestation counts.
- Support pagination for large histories.
- Handle unavailable RPC or indexer data gracefully.

**Acceptance criteria**

- History is derived from authoritative chain data or a verifiable index.
- Pagination does not omit records.
- Temporary network failures do not corrupt displayed history.
- Stale data is clearly identified.

---

## 6. Smart Contract Requirements

**SCR-001**

The contract must be reviewed for correctness, security, and operational compatibility before mainnet deployment.

**Review scope**

1. Access control.
2. Signature validation.
3. Signature replay protection.
4. Nonce management.
5. Domain separation.
6. Precompile return-data validation.
7. Storage correctness.
8. Event completeness.
9. Integer bounds.
10. Gas consumption.
11. Denial-of-service resistance.
12. History-head integrity.
13. Plan lifecycle.
14. Attestation uniqueness.
15. Contract deployment and upgrade strategy.

### Specific items requiring engineering attention

- Confirm the `_domain` implementation against the actual wallet signing specification.
- Verify all precompile ABI encodings and return-data assumptions.
- Confirm the 4627-byte signature requirement against the supported ML-DSA-87 implementation.
- Test malformed, truncated, oversized, and unexpected precompile responses.
- Review whether the use of `assert` for block metadata bounds is appropriate.
- Confirm all emitted events contain sufficient data for independent indexing.
- Review whether the current contract needs a version identifier.
- Define how contract bugs will be handled if the deployed contract is immutable.
- Establish a documented migration procedure for future contract versions.

### Deployment requirements

- Maintain deployment records by network.
- Record source commit, compiler version, compiler settings, bytecode hash, constructor arguments, transaction hash, block number, and deployed address.
- Verify deployed bytecode against the reviewed source.
- Ensure frontend configuration points to the intended contract.
- Prevent accidental submission to the wrong chain or contract.
- Never treat a testnet contract as a production mainnet deployment.

---

## 7. Cryptographic and Protocol Security

**SEC-001**

A dedicated cryptographic integration review is mandatory.

**Integration evidence**

- The exact ML-DSA-87 signing workflow.
- The exact public-key registration workflow.
- Proof-of-possession validation.
- The supported signature representation.
- The exact precompile interfaces.
- The signing-message encoding.
- The nonce and replay-protection model.
- The chain and contract domain separation.
- Key rotation and revocation behavior.
- Failure behavior when precompiles are unavailable.

### Mandatory real-world test cases

- Valid ML-DSA-87 signature.
- Invalid signature.
- Wrong public key.
- Unregistered key.
- Incorrect algorithm identifier.
- Missing proof of possession.
- Incorrect signature length.
- Modified signed message.
- Stale nonce.
- Replayed transaction.
- Different contract address.
- Different chain identifier.
- Precompile unavailable.
- Malformed precompile response.
- Wallet cancellation.
- Wallet account change during signing.

The existing mocked verifier tests must remain explicitly labelled as unit tests. They must never be described as proof that the ML-DSA-87 implementation itself works.

---

## 8. Frontend and User Experience

**UX-001**

The frontend must provide a complete and understandable researcher workflow.

**Required pages**

1. Home / Dashboard.
2. Connect Wallet.
3. Submit Experiment.
4. Experiment History.
5. Experiment Detail.
6. Independent Replication / Attestation.
7. About / Documentation.
8. Verification Instructions.
9. Error and transaction-status states.

### User experience requirements

- Responsive desktop and mobile layouts.
- Accessible controls and clear labels.
- Clear wallet and network status.
- Clear transaction progress.
- Clear errors and recovery instructions.
- Confirmation before irreversible transactions.
- No misleading success messages.
- No hidden dependence on a particular browser state.
- No sensitive data stored unnecessarily.
- Clear distinction between demo data and real experiment execution.

### Transaction states

- Not started.
- Awaiting wallet approval.
- Submitted.
- Pending.
- Confirmed.
- Failed.
- Rejected by user.
- Timed out or temporarily unknown.

A transaction timeout must not automatically be treated as a failed transaction. The application should check the chain before allowing an unsafe retry.

---

## 9. Quantum Execution and Reproducibility

**Q-001**

ShotLog must accurately represent how an experiment was executed.

The platform must not imply that it executes a quantum circuit when it only records uploaded data.

### Execution-source classification

Every record identifies its execution source.

- Quantum hardware.
- Named quantum simulator.
- Classical sampler or custom demonstration.
- Other explicitly described environment.

### Reproducibility metadata

Include the applicable execution details.

- Circuit format and version.
- SDK name and version.
- Backend name and version.
- Number of shots.
- Random seed, where applicable.
- Noise model, where applicable.
- Transpilation settings, where applicable.
- Execution timestamp.
- Provider job ID, where available.
- Relevant calibration or backend metadata, where available.

### Reproduction workflow

1. Retrieve the original experiment record.
2. Download the circuit and required metadata.
3. Select a compatible execution environment.
4. Run the experiment independently.
5. Generate the result fingerprint.
6. Compare results using a documented comparison method.
7. Submit an agreement or disagreement attestation.
8. Preserve the reproduction evidence.

### Scientific comparison policy

For probabilistic quantum experiments, exact file equality may not be the appropriate scientific comparison.

Show the type of evidence recorded.

- Exact artifact fingerprint matching.
- Exact result-file matching.
- Statistical agreement under a defined comparison method.
- A human or researcher attestation without automated statistical validation.

If statistical comparison is supported, its algorithm, thresholds, assumptions, and limitations must be documented and versioned.

---

## 10. Backend, Infrastructure, and Data Availability

**INF-001**

The production system must be reliable even when individual infrastructure components fail.

**Infrastructure requirements**

- Define supported RPC endpoints.
- Define RPC failover behavior.
- Add health checks.
- Add request timeouts and retry policies.
- Prevent duplicate transactions after uncertain responses.
- Define indexing and event-retrieval strategy.
- Monitor chain synchronization.
- Handle rate limits.
- Handle unavailable precompiles.
- Define frontend and backend configuration management.
- Establish backup and recovery procedures for off-chain artifacts.

### Off-chain artifact availability

Blockchain fingerprints do not automatically guarantee that circuit files, result files, or manifests remain available.

**Storage requirements**

- Where artifacts are stored.
- Who controls the storage.
- How long files are retained.
- Whether files are publicly accessible.
- How integrity is verified after retrieval.
- How unavailable artifacts are restored.
- Whether multiple storage providers or backups are required.

No production claim should imply permanent artifact availability unless the storage design supports it.

---

## 11. Privacy and Data Protection

**SEC-002**

The platform must make the public nature of blockchain data clear.

- Warn users before publishing sensitive metadata.
- Do not upload private keys or wallet recovery phrases.
- Do not expose signing secrets.
- Avoid collecting unnecessary personal information.
- Define whether uploaded artifacts are public or private.
- Provide a documented retention policy.
- Protect any off-chain account or operational data.
- Document that confirmed on-chain records generally cannot be deleted by the application.

The product must not promise that public blockchain data can be erased.

---

## 12. Testing and Quality Assurance

**QA-001**

The platform must have automated and manual tests across all critical layers.

### A. Smart contract tests

- Constructor configuration.
- Plan commitment.
- Key registration checks.
- Algorithm checks.
- Proof-of-possession checks.
- Signature validation.
- Nonce increments.
- Stale signatures.
- Run submission.
- Outcome validation.
- History chaining.
- Unknown run IDs.
- Plan ownership.
- Plan timing.
- Author self-attestation prevention.
- Duplicate attestation prevention.
- Agreement and disagreement.
- Invalid replica hashes.
- Precompile failures.
- Malformed precompile responses.
- Event correctness.
- Boundary conditions.

The existing 30 tests provide a useful baseline. Expand them where the security review identifies gaps.

### B. Frontend tests

- Wallet connection.
- Account switching.
- Network switching.
- Registration status.
- Form validation.
- File uploads.
- File hashing.
- Canonicalization.
- Submission signing.
- Transaction lifecycle.
- Run detail rendering.
- History rendering.
- Artifact matching and mismatching.
- Attestation flow.
- RPC errors.
- Wallet rejection.
- Browser refresh and recovery.

### C. Integration tests

**Integration environment**

- A real Diana testnet node.
- The real deployed contract.
- Real registered test accounts.
- Real ML-DSA-87 signatures.
- Real QoreChain precompiles.
- Real wallet signing.
- Real transaction confirmation.

### D. End-to-end tests

1. Connect a wallet.
2. Confirm key registration.
3. Submit an experiment.
4. Confirm the transaction.
5. Open the run detail page.
6. Download the artifacts.
7. Verify the fingerprints.
8. Connect a separate account.
9. Independently reproduce the experiment.
10. Submit an attestation.
11. Verify the attestation on-chain.
12. Confirm the updated history and attestation counts.

### E. Reliability tests

- RPC outage.
- Wallet disconnect.
- Transaction timeout.
- Repeated submission.
- Browser refresh during submission.
- Invalid file upload.
- Large file upload.
- Slow network.
- Contract revert.
- Precompile failure.
- Indexing delay.

### F. Security testing

- Static analysis.
- Solidity linting.
- Dependency vulnerability scanning.
- Secret scanning.
- Fuzz testing.
- Invariant testing.
- Independent smart contract security review.
- Frontend security review.
- Cryptographic integration review.

### Test reporting

Record each result in the release candidate test report.

- Test name.
- Environment.
- Version and commit.
- Expected result.
- Actual result.
- Pass/fail status.
- Relevant logs or transaction references.
- Known limitations.

---

## 13. Performance and Scalability

**PERF-001**

The production system must be tested under realistic usage.

**Measurements**

- Page load time.
- Wallet connection time.
- File hashing time.
- Transaction preparation time.
- Transaction confirmation time.
- Run-history retrieval time.
- Run-detail retrieval time.
- Artifact download time.
- Concurrent read traffic.
- Concurrent submission traffic.
- RPC rate-limit behavior.
- Gas consumption.

The team must define measurable service targets before launch.

**Proposed targets**

- Core application pages should load within 3 seconds at the 75th percentile under the agreed test conditions.
- Read operations should provide a useful response or explicit timeout within 5 seconds under normal network conditions.
- Transaction status should remain accurate even when confirmation takes longer than expected.
- The application must not silently lose a submission during a retry or refresh.

These proposed targets require measurements under the agreed test conditions.

---

## 14. Monitoring and Operations

**OPS-001**

The production release must include operational visibility.

**Monitored signals**

- Frontend availability.
- RPC availability.
- Chain connectivity.
- Contract read failures.
- Transaction failures.
- Wallet integration failures.
- Precompile errors.
- Indexing delays.
- Artifact storage failures.
- Unusual submission patterns.
- Dependency and security alerts.

**Operations documents**

- Deployment runbook.
- Rollback or migration procedure.
- Incident response procedure.
- RPC outage procedure.
- Contract failure procedure.
- Key-registration support procedure.
- Artifact recovery procedure.
- Security incident escalation procedure.
- Release checklist.
- Known limitations and supported environments.

Do not log private keys, recovery phrases, or sensitive wallet signing data.

---

## 15. Documentation Requirements

**DOC-001**

The repository must include complete documentation for developers, users, and maintainers.

1. Project overview.
2. Architecture diagram.
3. Smart contract specification.
4. Contract deployment guide.
5. Wallet setup guide.
6. ML-DSA-87 integration guide.
7. Signing-message specification.
8. Canonicalization and hashing specification.
9. Experiment submission guide.
10. Independent replication guide.
11. Attestation specification.
12. Supported circuit formats.
13. Supported simulator and hardware integrations.
14. API and event reference, where applicable.
15. Security and threat model.
16. Privacy and data-retention policy.
17. Troubleshooting guide.
18. Production deployment runbook.
19. Versioning and migration policy.
20. Known limitations.

Documentation must match actual application behavior. Unsupported features must be clearly identified.

---

## 16. Release and Deployment Strategy

**REL-001**

Production release must be staged.

### Phase 1 - Testnet hardening

- Complete real PQC integration tests.
- Resolve signing-domain compatibility.
- Complete contract security review.
- Complete frontend integration tests.
- Test independent replication.
- Validate artifact storage.
- Resolve all critical and high-severity defects.

### Phase 2 - Release candidate

- Freeze the release scope.
- Tag the release commit.
- Rebuild and test from a clean environment.
- Verify the contract source and deployed bytecode.
- Perform end-to-end tests.
- Publish release notes.
- Obtain engineering and security approval.

### Phase 3 - Production deployment

- Confirm production network configuration.
- Deploy the reviewed contract.
- Verify deployed bytecode.
- Configure the production frontend.
- Confirm wallet and cryptographic integration.
- Verify monitoring and alerting.
- Run production smoke tests.
- Publish supported network and contract information.

### Phase 4 - Post-launch verification

- Monitor failures and performance.
- Verify real submissions.
- Verify independent attestations.
- Confirm artifact availability.
- Review incidents.
- Publish operational status.
- Prioritize fixes based on real usage.

---

## 17. Prioritized Implementation Roadmap

### P0 - Mandatory before production

These are release blockers.

1. Validate real ML-DSA-87 signing and verification end to end.
2. Resolve and document the QoreX message-domain compatibility issue.
3. Complete independent smart contract security review.
4. Verify the deployed contract bytecode against reviewed source.
5. Complete real wallet-to-contract integration tests.
6. Test independent replication with separate registered accounts.
7. Define and validate canonicalization and fingerprint specifications.
8. Implement reliable transaction lifecycle and retry handling.
9. Establish artifact storage and recovery guarantees.
10. Complete end-to-end testing.
11. Complete threat model and incident response documentation.
12. Define production network, deployment, and migration procedures.

### P1 - Required for a dependable public release

1. Improve history pagination and indexing.
2. Add comprehensive RPC health and failure handling.
3. Add monitoring and alerting.
4. Add artifact availability monitoring.
5. Improve accessibility and mobile usability.
6. Add detailed troubleshooting guidance.
7. Add performance and load testing.
8. Add automated dependency and secret scanning.
9. Add release automation and deployment checks.
10. Define support and maintenance ownership.

### P2 - Future product enhancements

1. Integrate real quantum simulator providers.
2. Integrate selected quantum hardware providers.
3. Support additional circuit formats.
4. Add reproducibility comparison tools.
5. Add statistical comparison methods for probabilistic results.
6. Add research project and team organization.
7. Add exportable provenance reports.
8. Add advanced experiment search and filtering.
9. Add additional blockchain network support.
10. Add research institution integrations.

---

## 18. Definition of Done

ShotLog must not be declared production-ready until all mandatory criteria below have documented evidence.

| Area | Production acceptance criterion |
|---|---|
| Smart contract | Independent security review completed. Critical and high-severity findings resolved. Release-blocking findings in the Diana checklist remediated and verified. |
| Cryptography | Real ML-DSA-87 signing and verification confirmed end to end |
| Wallet | Supported wallet workflows pass, including rejection and recovery cases |
| Domain separation | Chain, contract, account, action, and nonce behavior verified |
| Submission | Complete experiment submission works without duplicate or false-success states |
| Fingerprinting | Canonicalization and hashing produce consistent independent results |
| History | Author history can be independently reconstructed and verified |
| Attestation | A separate account can reproduce and attest successfully |
| Artifact verification | Modified and missing files are detected correctly |
| Storage | Artifact availability, retention, and recovery are documented and tested |
| Reliability | RPC, wallet, transaction, and storage failure cases are tested |
| Frontend | Automated, integration, and end-to-end tests pass |
| Operations | Monitoring, alerts, incident response, and recovery procedures are active |
| Deployment | Production bytecode and configuration are independently verified |
| Documentation | User, developer, security, and operational documentation is complete |
| Governance | Named owners approve the release and accept documented residual risks |

A passing test suite is necessary, but it is not by itself sufficient to satisfy this definition of done.

---

## 19. Required Deliverables From the Team

1. Updated architecture diagram.
2. Final smart contract source and deployment manifest.
3. Independent smart contract audit report.
4. Real ML-DSA-87 integration test report.
5. QoreX signing-message compatibility specification.
6. Canonicalization and hashing specification.
7. Frontend and contract test reports.
8. End-to-end test report.
9. Independent replication demonstration.
10. Artifact storage and recovery design.
11. Performance and reliability test report.
12. Threat model and privacy documentation.
13. Production deployment runbook.
14. Monitoring and incident response plan.
15. Final production-readiness sign-off.

Each deliverable should have an owner, reviewer, completion date, and evidence link.

---

## 20. Decisions Required From the Project Lead

Record these decisions before approving the production implementation.

1. **Deployment target:** Is the first production release intended for QoreChain mainnet, or will it remain on Diana testnet until a later release?
2. **Execution scope:** Will ShotLog only record external quantum executions initially, or must it integrate directly with quantum simulators and hardware providers?
3. **Artifact storage:** Which storage solution will be the authoritative source for circuit, result, and manifest files?
4. **Replication policy:** What constitutes a valid independent reproduction for probabilistic quantum experiments?
5. **Attestation policy:** Will attestations be permissionless, or will the platform require approved research participants?
6. **Contract migration:** If a production contract has a security issue, what is the approved migration and historical-record verification process?
7. **Maintenance:** Who owns production monitoring, incident response, and ongoing dependency updates?
8. **Release criteria:** Who has final authority to approve the production launch?

---

## 21. Release sign-off

The next Diana evidence is a fresh QoreX submission and a separate-account replication with confirmed receipts. Resolve the reviewed security findings and obtain independent sign-off. [Diana release checklist](RELEASE_CHECKLIST.md).

Before authorizing a production launch, the project lead records the acceptance evidence in section 18, confirms artifact retention and recovery, and assigns ownership for monitoring and incident response.

**End of PRD**
