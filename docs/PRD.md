# ShotLog: product requirements

Version 2, 27 November 2026. Status: ready to build. Owner: the team (3 members). Builder: the friend running Astra.
Category: Post-Quantum dApp. Level: Intermediate. Network: QoreChain testnet `qorechain-diana` (EVM chain id 9800).
Deadline: 2 December 2026 23:59 UTC, which is 3 December 05:29 IST.

Alternative ideas and the choice process: docs/IDEAS.md and docs/EXPLORATION.md. Companion files: AGENTS.md (rules), docs/ARCHITECTURE.md, docs/CONTRACT_SPEC.md, docs/APP_SPEC.md, docs/API_CONTRACTS.md, docs/TEST_PLAN.md, docs/THREAT_MODEL.md, docs/TASKS.md, docs/DEMO_AND_SUBMISSION.md, docs/DECISIONS.md, docs/GLOSSARY.md, docs/reference/RESEARCH.md, docs/reference/fest-rules.md.

## 1. Summary

ShotLog is a public ledger for quantum experiment results. An author signs the fingerprint of a run (circuit, settings, counts) with a post-quantum key. A smart contract on QoreChain checks that signature on chain with the `pqcVerify` precompile, then stores the record. A second person who reran the experiment can countersign "agrees" or "disagrees". Anyone can later drop the original files into the app and see whether they match the record.

One sentence for the project page: "A signed, dated, replicable record of quantum experiment results, verified on chain with ML-DSA-87."

## 2. Why this exists

1. Quantum results travel as screenshots, notebooks and CSVs. Later it is hard to show which circuit ran, with what settings, on which backend, and when. A survey of 127 quantum papers (arXiv 2607.08348) found 24.4 percent share code, 64.5 percent of those failed to run in a clean environment, 13.4 percent gave a full environment spec, and 2.4 percent fully described the hardware.
2. Existing tools record this locally. QBOM (csnp/qbom) writes environment, circuit hash, transpilation, calibration, shots, job id and result hash into local JSON files. It does not sign them and does not anchor them anywhere, so a record shows integrity but not who made it or when.
3. A research record should last for years. ECDSA signatures are the weak point: Google Quantum AI (arXiv 2603.28846) estimates breaking 256-bit elliptic curve keys with about 1,200 to 1,450 logical qubits and 70 to 90 million Toffoli gates, and IonQ (arXiv 2609.05625) estimates 19,397 trapped-ion qubits and about 26 days per attempt. These are estimates, not machines that exist. NIST IR 8547 (October 2026) deprecates ECDSA and EdDSA after 2030 and disallows them after 2035, and names ML-DSA (FIPS 204) as the replacement.
4. So a signed lab record made today with a classical key could be forged later. ShotLog signs with ML-DSA-87 and verifies that signature on chain.

What ShotLog proves: this registered post-quantum key signed this fingerprint, and the chain accepted it at this block and time.
What ShotLog does not prove: that the experiment really ran on the named hardware, or that the author told the truth. A dishonest author can sign a fake result. Attestations from other people are how that risk is reduced. The README and the video must say this in plain words.

## 2b. What is new here

Compared with what we found (see docs/reference/RESEARCH.md, second pass):
1. Signed and dated: QBOM-style records are unsigned local files. ShotLog adds an ML-DSA-87 signature checked on chain and a block time.
2. Author hash chain. Each submission commits to the author's previous submitted run. A reader can check a displayed history against the recorded head to detect missing or reordered submissions. Runs never submitted leave no trace.
3. Outcome status: failed and aborted runs are first-class records, not silence.
4. Plan commitment: an author can commit the plan (circuit, settings) in one block and later reference it from the run. This is pre-registration for quantum experiments.
5. Evidence-aware manifest: each field says whether it came from the provider, the application, was derived, or is unavailable, following the cross-provider provenance paper (arXiv 2608.08272). Counts and probabilities are kept apart.
6. Replication judged with a stated rule: the app suggests agree, disagree or inconclusive from a sampling bound and a chi-square test, so a verdict is not just opinion. Hardware counts are never compared by hash.
7. Post-quantum from the first signature, and the verifier swappable (one internal function) for future precompiles.

We state these as "we found no tool that combines these", not as proof of novelty.

## 3. Users and jobs

| User | Job | What they do in the app |
|---|---|---|
| Author | Get a dated, signed record of a run | Connects, passes the readiness check, picks files, fills settings, signs, submits |
| Replicator | Say whether they reproduced a run | Opens a run, reruns elsewhere, signs agree or disagree with their own result fingerprint |
| Reader | Check a citation | Opens a run, drops the original files, sees match or mismatch |
| Juror | Judge the project | Reads README, watches video, opens the live app, checks docs/evidence on the explorer |

The juror is a real user of this document. Everything a juror needs must be reachable in two clicks from the README.

## 4. Goals and non-goals

Goals, in order:
1. A working, deployed contract that really calls `pqcKeyStatus` and `pqcVerify` and that rejects bad input in tested ways.
2. A working app that does the full flow on testnet with real transactions.
3. Evidence on chain for every claim, listed in docs/evidence/README.md.
4. Honest security notes, including what the project cannot do.
5. Documentation a stranger can follow.

Non-goals: tokens or payments, encryption, mainnet, IPFS or other storage, any backend server, user accounts, SVM, cross-VM calls, AI agents, a mobile app, support for circuit formats other than plain text.

## 5. Scope

### P0 (must ship)
1. `ShotLog.sol`: `submitRun`, `attest`, views, events, custom errors.
2. Fingerprint and message library in TypeScript with shared test vectors.
3. Web app: connect, readiness panel, submit flow, run page with file check, attest flow, history.
4. Foundry tests (mocks plus real-signature tests), vitest tests.
5. Deployment to diana, scoped EVM window, scripts that prove real behavior including attacks.
6. QCAI audit run twice with repo files as the FAQ asks.
7. README, threat model, AI_USAGE.md, 3 minute video, cover image, project form.

### P1 (only if P0 is green by the evening of 1 December IST)
- Replication check in the browser (OpenQASM 2 subset, simulator up to 10 qubits, total variation distance).
- History filters by author and by backend.

### Cut list, in the order to cut if time runs out
0. Plan commit UI (T-20). The contract function stays and scripts use it.
1. Hosting the public deployment (the app still runs locally, say so).
2. History page (keep run page).
3. Attest UI (keep attest in the contract and scripts, show it in the video using the script).
4. Never cut: contract, tests, evidence, audit files, README, video.

## 6. User flows

### Flow A: Author submits a run
1. Open the app. If QoreX is not found, show install and testnet instructions.
2. Connect. App checks chain id 9800 and lists accounts. If the native account and EVM account differ, stop with a clear message.
3. Readiness panel loads: key registered, possession proven, window live, balance. Fix links for each failure.
4. Author selects a circuit file (text) and a counts file (JSON), enters backend name, shots, software version, optional seed.
5. App shows the three fingerprints and the exact message that will be signed, in readable form.
6. Author approves the signature in QoreX. App verifies the signature against the registered key before sending.
7. App sends `submitRun`. States: waiting for wallet, sent, confirmed or failed with decoded reason.
8. App shows the run page with an explorer link.

### Flow B: Reader checks files
1. Open a run by id or by transaction hash.
2. Drop circuit and counts files. App canonicalizes and hashes in the browser, nothing is uploaded.
3. Each fingerprint row shows match or mismatch. If the manifest fields are entered too, the manifest row shows as well.

### Flow C: Replicator attests
1. Open the run, press Attest. The author cannot attest and sees why.
2. Choose agree or disagree, provide the replica counts file (hash is computed), sign, send.
3. Counts on the run page update.

### Flow D: Browse history
List from `RunSubmitted` events starting at the deployment block, with attestation counts from `Attested` events.

## 7. Functional requirements

Each requirement has an id, a statement and acceptance checks a person can run. Ticket ids are in docs/TASKS.md.

| ID | Requirement | Acceptance | Ticket |
|---|---|---|---|
| FR-1 | Readiness panel: key registered, algorithm id 1, possession proven, window live with remaining transactions and value, balance. Each failing state shows the fix and a link. | Three real accounts show three states: no key, key without window, ready. Screenshots saved. | T-07 |
| FR-2 | Fingerprints and manifest built as in docs/ARCHITECTURE.md. | Same vectors pass in vitest and in Foundry. `expectedSubmitMessage` on the deployed contract equals the full prefixed TypeScript output for one vector. | T-05 |
| FR-3 | ML-DSA-87 signature over the run message, shown in readable form before approval. | Signature verifies in the page against the registered key and on chain. | T-08 |
| FR-4 | `submitRun` sent and confirmed. Errors decoded: window codes 26, 27, 28, key not registered, wrong algorithm, possession not proven, bad signature, wrong nonce. | Real run on diana from the UI. Every error has a message and a test. | T-08 |
| FR-5 | Run page by id or transaction hash, with in-browser file check. | Changing one byte turns that row to mismatch. | T-09 |
| FR-6 | `attest`: one per account per run, author cannot attest. | Both rules tested. Two real accounts attest on diana. | T-10 |
| FR-7 | History from events from the deployment block. | Every run appears with counts. | T-11 |
| FR-8 | Security as in docs/THREAT_MODEL.md. | Fuzz and invariant tests pass. Both audit stages saved. Attack scripts fail in the expected way on chain. | T-03, T-12 to T-15 |
| FR-11 | Failed and aborted runs can be submitted with an outcome field. Attest only works on completed runs. | Tests for all three outcomes. UI offers the choice with an explanation. | T-03, T-08 |
| FR-12 | Author hash chain: the signed message includes the author's head, the contract updates it, the run page shows a link to the previous run. | Invariant test. A script that skips a run shows the chain still verifies from events, and a forged prevHead fails. | T-03, T-11 |
| FR-13 | Plan commit: `commitPlan` then a run referencing it. Run page shows "planned N blocks before the run". | Tests plus one real plan and run on diana. UI for committing is P1, scripts are P0. | T-03, T-15, T-20 |
| FR-14 | Replication suggestion in the attest flow using the rule in docs/ARCHITECTURE.md. | Simulation test passes (99 percent consistent for same distribution, differing distributions not consistent). | T-10 |
| FR-9 | Network and wallet guard: refuses any write if chain id is not 9800, if the account does not match, or if QoreX is missing. | Manual test with a wrong network. | T-06 |
| FR-10 | Accessible and readable UI: keyboard operable, labels on inputs, contrast, no color-only status. | Checklist in docs/APP_SPEC.md passes. | T-06 to T-11 |

## 8. Non-functional requirements

- No backend. No analytics. No third-party calls except chain RPC and REST.
- Privacy: only hashes go on chain. Files never leave the browser.
- Gas: record the gas used by `submitRun` and `attest` in docs/evidence. pqcVerify costs about 85,000 to 90,000 gas by the docs, plus 25,000 and 8 per byte of the precompile's own formula (T-02 measures it).
- Window: one scoped window for ShotLog only, with the smallest transaction count and value that covers the demo.
- Performance: hashing a 5 MB file under 1 second on a laptop. App first load under 3 seconds on broadband.
- Browser support: current Chrome and Firefox desktop with QoreX.
- Reproducibility: a fresh clone builds with documented commands. Dependencies pinned in lockfiles. No `latest` tags (the reproducibility paper lists them as a common failure).

## 9. Data model (summary)

Run: author, block number, timestamp, manifestHash, resultHash, keyHash, agrees, disagrees. Attestation: one per account per run, with the replica result hash and verdict in the event. Details and the exact Solidity are in docs/CONTRACT_SPEC.md.

Manifest fields come from the provenance research (arXiv 2610.09931 and QBOM): circuit hash, result hash, backend, shots, seed, software. See docs/ARCHITECTURE.md for why the seed is optional and why layout, routing and calibration references are optional free-text fields in v1.

## 10. Rubric mapping

| Criterion (weight) | Plan | Proof the juror can find |
|---|---|---|
| Works as described (25) | Live app, full flow on diana, scripts for everything the UI does | Video, live link, docs/evidence hashes on the explorer |
| QoreChain tech verified (25) | @qorechain/sdk and @qorechain/evm in package.json, precompiles in Solidity, scoped window, key registration with proof of possession, Foundry deploy, ticks on the form only for real kits | package.json, contracts/ShotLog.sol, project page addresses, evidence table |
| PQ correctness and security (20) | Verify against registered key, require possession proof, per-account nonce, domain-separated message, attack scripts, threat model, two audits | docs/THREAT_MODEL.md, docs/AUDIT.md, both PDFs, failed-attack hashes |
| Originality (15) | Quantum-specific, fills the gap QBOM leaves (signing and time), replication attestations | README "Related work" section |
| Clarity, UX, docs (15) | Readiness panel with fixes, decoded errors, short README, full docs | README, docs folder |

## 11. Success measures

Ship-level: all P0 done, 8 or more real hashes in docs/evidence, both audits saved, video under 3:00, repo public with licence. Quality-level: coverage above 90 percent on ShotLog.sol, 4 invariants, 0 open audit rows. Target: a Top-Quality score of 70 or more and a top-3 place.

## 12. Assumptions

1. Testnet precompiles stay active (the docs say they are active on testnet only).
2. QoreX can produce an ML-DSA-87 signature through `signArbitrary` or an equivalent. If not, the script signer fallback applies (ARCHITECTURE.md).
3. The intended browser sender is QoreX. T-00 confirms the path on diana and decides whether to approve a separate EVM wallet for the same account. Script mode can prove the contract flow. FR-4 requires a real run submitted from the UI.
4. The faucet still gives test QOR once per 24 hours per account.

## 13. Risks

| # | Risk | Likelihood | Impact | Response |
|---|---|---|---|---|
| R1 | `signArbitrary` output is not a plain ML-DSA signature | Medium | High | T-02 gate, script signer fallback |
| R2 | pqcVerify wants a different message encoding (context string) than we build | Medium | High | T-02 tests with the live precompile before any contract work |
| R3 | The installed QoreX build cannot send under a ShotLog-only window | High | High | Decide the browser sender at T-00 using testnet evidence. Keep FR-4 open if only script mode works. |
| R4 | Testnet downtime or an upgrade mid-week | Medium | Medium | Keep deployments.json, scripts to redeploy in one command, record evidence early |
| R5 | REST has no CORS headers, browser reads fail | Medium | Low | Read through EVM RPC, REST optional |
| R6 | solc 0.8.24 default EVM target not supported | Low | Medium | Lower `evm_version`, T-02 checks |
| R7 | SDK 0.14.0 vs testnet v3.2.9 mismatch | Medium | Medium | T-02 runs read helpers, pin what works |
| R8 | Faucet limit (once per 24h) starves test accounts | Medium | Medium | Fund all accounts on Friday, keep small windows |
| R9 | Team has little web or Solidity experience | Medium | High | One ticket per Astra session, review every diff |
| R10 | Crowded category of vaults and notaries | High | Medium | Keep the quantum angle visible in UI and video |
| R11 | Rules or prizes change | Low | Medium | Re-read Rules page on 1 and 2 December |
| R12 | Missing the deadline | Medium | Critical | Feature freeze Tuesday night, cut list in section 5 |

## 14. Open items for the team

1. Confirm ShotLog as the idea.
2. Are all three members enrolled students during the fest?
3. Who owns the project on build.qorechain.io?
4. Is anyone able to run on real quantum hardware? If yes, one real run in the demo is worth more than ten simulated ones.
