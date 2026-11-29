# ShotLog Implementation Plan

> Execute one named ticket per session using [TASKS.md](../../TASKS.md). The checkboxes describe future work. Record any decision that changes the specs in [DECISIONS.md](../../DECISIONS.md).

**Goal**

Ship a working ShotLog on `qorechain-diana` where an author anchors a signed quantum-experiment record, a reader verifies shared files, and a second account signs a replication verdict. Include a scoped EVM window, real transaction evidence, two QCAI audit reports, and a submission a juror can reproduce.

**Architecture**

A static React app canonicalizes and hashes files locally. QoreX signs the record message, and the Solidity contract checks it against the sender's registered ML-DSA-87 key before storing the record. The app reads records and events directly from diana. Testnet scripts share the app's encoding and use the same contract ABI.

**Stack**

Solidity `0.8.24`, Foundry and `forge-std`, React, Vite, strict TypeScript, viem, Vitest, and the QoreChain kits. The architecture requires Node 20 or newer. Pin a tested Node version, tools, dependencies and lockfiles in T-01.

**Specs**

[PRD](../../PRD.md), [architecture](../../ARCHITECTURE.md), [fixed contract ABI](../../CONTRACT_SPEC.md), [app spec](../../APP_SPEC.md), [chain API contract](../../API_CONTRACTS.md), and [test plan](../../TEST_PLAN.md).

## What exists on 27 November 2026

The supplied pack contains 19 Markdown files, `.gitignore` and `.env.example`. The environment template has four public settings and blank key slots for deployment, the author and two attesters. There is no Git checkout, application, Solidity source, package manifest, CI workflow, deployment record, test suite, or audit PDF. The on-chain evidence table is empty. `git status --short --branch` reports that the folder is outside a Git repository. Node `24.11.1` and npm `11.6.2` are available on this Windows host. `forge`, `cast`, and `qorechaind` were absent from PATH during the review.

| Material reviewed | Use during implementation |
| --- | --- |
| [AGENTS](../../../AGENTS.md), [handoff](../../../HANDOFF.md), [tasks](../../TASKS.md), [.gitignore](../../../.gitignore), [.env.example](../../../.env.example) | Ticket boundaries, team ownership, and local secret hygiene. The handoff is an overview. Read the specs required by AGENTS before coding. |
| [PRD](../../PRD.md), [architecture](../../ARCHITECTURE.md), [contract](../../CONTRACT_SPEC.md), [app](../../APP_SPEC.md), [API contracts](../../API_CONTRACTS.md) | Define v2 behavior. Circuit and counts files stay local, and the deployed ABI stays fixed. Treat API entries marked UNVERIFIED as spike questions. |
| [Exploration](../../EXPLORATION.md), [ideas](../../IDEAS.md), [decisions](../../DECISIONS.md), [glossary](../../GLOSSARY.md), [research](../../reference/RESEARCH.md) | Use ShotLog as the default Plan A. T-00 records the decision. Alternatives B to E share the same signing dependency and have no implementation work in this plan. |
| [Test plan](../../TEST_PLAN.md), [threat model](../../THREAT_MODEL.md), [evidence table](../../evidence/README.md) | Turn design claims into test assertions, receipts, and reproducible rejection evidence. Finish the threat model with observed behavior. |
| [Fest notes](../../reference/fest-rules.md), [demo and submission](../../DEMO_AND_SUBMISSION.md), [AI usage](../../../AI_USAGE.md) | Guide the two audit submissions, three-minute video, project listing and ongoing build log. |

## Global constraints

- Allow writes only on EVM chain `9800` (`0x2648`) with the matching native `qorechain-diana` coin-60 account. Discover QoreX by EIP-6963 `network.qore.qorex` or `window.qorex`. QoreX signs the record. The current browser sender policy is QoreX only. T-00 records any approved sender change in `AGENTS.md` and D-11 together. The browser has no key inputs. Operators keep throwaway testnet credentials in their ignored local environment or wallet, and evidence contains public data only.
- Keep the contract ABI in `CONTRACT_SPEC.md`. Use the documented lowercase precompile addresses ending `0a01` and `0a02`. Decode all four key-status values and require registration, algorithm `1` and proof of possession. Check the signature with that key. Use deterministic signing and send zero value to the precompiles.
- Keep files and notes in the browser. The chain holds fingerprints and the run, plan and attestation metadata defined by the ABI. Callers and the UI use real chain state with explicit empty and unavailable states. Use named mocks only in tests. Keep the app static with direct chain reads.
- For every ticket, record the actual build and test commands, results and acceptance evidence. Make one substantive commit. Update behavior docs when required, explain added dependencies in the commit message, credit reused scaffolds and kits in the README, and track unrelated defects in `docs/NOTES.md`.

## Findings that affect the build

| Finding | Resolution and owning ticket |
| --- | --- |
| The earlier QoreX 0.3.x assumptions conflict with the current guide. It documents testnet sends, and a wallet approval can replace an existing window. | T-00 tests the installed wallet and verifies scope and nonce before and after the send. At Saturday 18:00 IST, keep QoreX if it works or approve a proven separate same-account EVM sender. Update `AGENTS.md` and D-11 together. If only scripts work, use them for chain evidence and keep T-08 open. T-02 verifies the result. [QoreX dApp guide](https://docs.qorechain.io/qorex/dapp-integration/), [extension guide](https://docs.qorechain.io/qorex/browser-extension/). |
| The signing spec now documents a Base64 `pq.signature`, algorithm `1`, and ML-DSA over the prefixed data with an empty context. The installed wallet can still wrap or transport the payload differently. | T-02 must extract 4,627 bytes from an actual return value and verify the exact bytes against a registered diana key. Select raw bytes (A) if the wallet preserves them. Select ASCII (B) if only string input proves workable. Record the complete encoding including the variant B verdict spelling if applicable. [QoreSign message signing v1](https://docs.qorechain.io/qoresign/spec/message-signing-v1/). |
| The app and evidence drafts expect code `28` for a target outside the scoped window. The official window reference puts an out-of-scope EVM send under `27` and an invalid window-opening request under `28`. | Capture actual EVM and native response text in T-02 and confirm on the final deployment in T-15. Match the codespace and code where supplied, and match documented text where JSON-RPC omits them. Fix the API notes, error fixtures and evidence expectations together. [EVM authorisation window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/). |
| The v2 ABI has three `expected*Message` views, one shared ShotLog nonce across three actions and seven invariants. The EVM account has its own nonce, advanced by window opening. | D-19 specifies full prefixed bytes for all three views. T-03 tests exact bytes and T-05 checks them across languages. T-08 distinguishes a stale EVM nonce from a stale ShotLog message signature. [EVM authorisation window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/). |
| `circuitHash` is inside the off-chain manifest. The contract exposes `manifestHash` and `resultHash` without a stand-alone circuit hash. | Proposed T-09 design. Make the canonical manifest copyable in T-08 and accept it in the run page. Authenticate that manifest against the on-chain hash before comparing its circuit hash. A reader can verify counts directly. A reader can also rebuild and check the manifest using the provided fields. If the reader cannot authenticate a reference for the circuit, display that state. |
| The architecture describes probabilities and optional provenance. The submit form describes counts and also mentions error logs, for which the manifest has no result type. | In T-05 document the canonical schema and validate it with fixtures. Keep probabilities as canonical decimal strings distinct from counts. Proposed T-08 behavior for failed or aborted runs without a result uses the zero hash and unavailable provenance. Keep the initial form on counts and document the missing-result representation before freezing vectors. Ask the team before adding an error-log result kind. |
| The tickets put the statistics suggestion in T-10 and the in-browser simulator in T-18. T-18 mentions a prefilled verdict, while the app spec requires a user choice. | Implement the advisory counts comparison in T-10. Keep the parser and simulator as stretch work. Display advisory results with no default verdict. Author history is queryable on chain. A backend filter requires authenticated off-chain manifests because events carry no backend field. |
| An author hash chain covers submissions and a plan commitment establishes ordering of on-chain records. | T-16 checks the README, contract spec, PRD, D-13, handoff and demo narration against the threat model. A displayed sequence can be checked against the recorded head. Runs never submitted leave no trace. An earlier plan commitment establishes the order of the commitments. Reviewers can compare plan fields off chain. |

## Review focus

| Case that could break the normal flow | Test and owner |
| --- | --- |
| JavaScript enumerates numeric-looking bitstring keys ahead of leading-zero keys. A sorted object followed by `JSON.stringify` can produce the wrong bytes. | T-05 pins the exact output `{"00":2,"01":0,"10":1,"11":2}` for an out-of-order input. Emit keys in sorted order explicitly. Include unsafe integers, invalid UTF-8 and shot-count validation. |
| The author signs and then changes account, network or form contents, submits in another tab, or opens a new window. | T-06 and T-08 test stale ShotLog signing state and the separate EVM nonce changes. Refresh the EVM nonce after opening the window and before signing the transaction. |
| A transaction hash is valid but belongs to an unrelated or reverted transaction. | T-09 resolves only successful receipts with a `RunSubmitted` log from the configured deployment. Test a same-topic log from another address and a missing receipt. |
| An RPC or REST fetch fails while the wallet or page is changing. | T-07 tests timeout, bad response and stale response after changing accounts. T-11 tests a skipped history chunk and shows a retry state if coverage is incomplete. |
| An original or replica file has too few shots, zero total, different width or only probabilities. | T-10 tests that the comparison can be unavailable or unable to certify, and that no verdict is automatically selected. |

## Schedule and dependencies

T-00 decides the browser sender. T-02 separately gates the contract and message library on a verified signing path. T-03 produces the ABI and signed-message views that T-04 and T-05 need. Once T-03 is ready, the team can submit the first audit while app tickets are being built. After audit fixes, T-15 and the demo must use the final deployed address.

| Target in IST | Exit for the day |
| --- | --- |
| Fri 27 Nov | Team owns the public repo and project, wallets are prepared, and test accounts have funding, PQC registration and hybrid transaction evidence. Check tool setup before the spike. |
| Sat 28 Nov | T-00 selects the project and browser sender by 18:00 IST. T-01 scaffolds and T-02 proves signing. Once T-02 clears, start T-03, T-04 and T-05. Hand T-03 source to the first audit as soon as it is testable. |
| Sun 29 Nov | Finish contract, deployment and vectors if needed. T-06 to T-08 prove the first real browser run. Work through available audit findings in T-13. |
| Mon 30 Nov | T-09 to T-11 deliver file check, attestation and history. Run T-14 after resolving stage-one findings. Update the deployment and app config if the audit changes the contract. |
| Tue 1 Dec | T-15 captures reproducible evidence on the final deployment. T-17 if the PRD schedule permits. Freeze features by Tuesday night. Stretch starts only if P0 is green and time remains before the freeze. |
| Wed 2 Dec | T-16 and clean-clone rehearsal. Team finishes video, cover, and project checks. Aim to be ready by 18:00 IST. |

The fest deadline is **3 December 2026 at 05:29 IST** (**2 December at 23:59 UTC**). The Rules page says the project becomes read-only at the deadline. The pack sets a final push cutoff of 05:00 IST. [Fest Rules](https://build.qorechain.io/rules).

## Team preparation

- [ ] **H-1.** Create a fresh public GitHub repo with MIT licence, README and the QoreChain Build GitHub App. Commit the supplied pack as the baseline. The pack has no local Git history to preserve.
- [ ] **H-2 and H-5.** Choose the project owner. Each of the three members registers individually. The owner creates one Post-Quantum dApp project, invites the others and fills in the country, AI-native option and public testnet addresses. Confirm campus eligibility and hardware access if relevant to the submission.
- [ ] **H-3.** Prepare a funded author and two distinct funded replicators to meet FR-6. Use the two blank attester slots in `.env.example` as the template for the operator's ignored `.env`. Keep an additional unregistered account for the readiness screenshot. Capture the registered-with-no-window state on one replicator before opening its window.
- [ ] **H-4.** Register the ML-DSA-87 key with proof of possession as the first transaction on each writing account, then send one hybrid transaction. Log both hashes. Fund and register early because the documented faucet interval is 24 hours per account. [Builder FAQ](https://build.qorechain.io/faq).
- [ ] **H-6.** The team posts its project summary in the fest Discord.

## T-00 to T-02. Prove the chain and wallet path

### T-00. Exploration and decision

- [ ] Run the ten Day 0 checks in `EXPLORATION.md` within its four-hour timebox. Inspect the pinned scaffolder in an isolated directory, compare the Rules, FAQ and current wallet and chain docs, and test using the team accounts. Install the minimum tooling needed for the checks early if `forge` or `cast` is unavailable.
- [ ] Log each result in `docs/reference/spike-log.md` with the command, public output, result and source. Keep unresolved runtime facts marked `UNVERIFIED` with an exact testnet check in `docs/API_CONTRACTS.md`. Log blockers in `docs/reference/problems.md`.
- [ ] During the spike, test QoreX as the EVM sender under a window limited to the team's probe and verify the scope after the send. If needed, test a separate wallet that sends from the same account while QoreX provides the ML-DSA signature. Keep both tests on diana.
- [ ] At Saturday 18:00 IST, record the project choice in `docs/DECISIONS.md` and update the browser policy in D-11 and `AGENTS.md` together with the evidence. Default to ShotLog and prefer QoreX. A separate same-account sender must be proven and approved by the team at the gate. If neither browser path works, document script mode for chain evidence and the open T-08 UI acceptance. Reuse the spike evidence in T-02.

### T-01. Scaffold and hygiene

- [ ] Run `npx create-qorechain-dapp@0.14.0 shotlog` in a temporary directory. Select the EVM Solidity or full-stack web template that supplies the needed pieces. Record the exact options and reused files in `docs/reference/scaffold-notes.md`. Carry the useful scaffold into the team repo and credit it. Verify kit versions against the [official kit list](https://build.qorechain.io/kits).
- [ ] Set up `foundry.toml`, `contracts/`, `test/`, `scripts/`, `app/package.json`, `app/package-lock.json`, strict `app/tsconfig.json`, and `.github/workflows/ci.yml`. Configure Foundry's source, test and script directories with those paths. Preserve the existing `.env.example` public settings and blank key slots, including `ATTESTER_2_KEY`. Use `scripts/` for Foundry deployment and `app/scripts/` for Node tooling so it can reuse the app's installed packages. Reconcile the pack's `script/` and `scripts/` references in T-01.
- [ ] On a fresh clone, run `forge build`, `forge test`, `npm --prefix app ci`, `npm --prefix app test`, and `npm --prefix app run build`. Use `npm.cmd` on PowerShell if script execution blocks the shim. An empty test suite is acceptable for this scaffold ticket. CI must run the same build and test commands with no testnet credentials.

### T-02. Signing and chain spike

- [ ] Build `spike/` as a disposable wallet test page and keep its source in the repo. Check native and EVM accounts, the installed build's declared capabilities and `eth_chainId`. Try the contract-spec payloads as raw bytes and as text. Capture the return shape, including the documented Base64 PQ signature and the verified byte length. Record the exact payload bytes and device/browser result.
- [ ] Use diana `eth_call` to read all four `pqcKeyStatus` outputs and verify the selected prefixed message with `pqcVerify`. Check that it returns `true` for the correct message and `false` for changed data. Test deterministic local signing with an empty context on an operator-controlled registered test key as the fallback. Confirm the active addresses and measure the call as requested by T-00. These are public-call checks against the team's own fixtures. [PQC precompile reference](https://docs.qorechain.io/developer-guide/evm-precompiles/).
- [ ] Deploy the small Solidity `0.8.24` probe under a short unscoped deployment window. If the default bytecode is refused, test a lower `evm_version` with the same compiler. Open a window scoped only to the probe and refresh the EVM nonce after it confirms. Confirm the T-00 sender result and record window scope and limits before and after approval. Read the CLI flags and budget fields needed by T-04 and T-15. Explicit open and close actions belong in the wallet or operator tooling. [QoreX dApp integration guide](https://docs.qorechain.io/qorex/dapp-integration/).
- [ ] Check SDK `0.14.0` reads against the actual node. Capture the real PQC account, window and bank-balance payloads. Record refusals for no window, exhaustion, a target outside scope, an invalid open request, a stale EVM nonce and missing EIP-155 replay protection where observable. Test REST access from the browser origin and verify the chosen local signature check in the static build. If REST is blocked, prove any available EVM key and balance reads, show window status as unavailable, and record the remaining FR-1 gap.
- [ ] Save `docs/reference/spike-signing.md` with the variant, wallet input and verifier bytes, signature extraction, compiler target, verification of the T-00 sender and scope, REST/SDK results and fallback. Update `docs/API_CONTRACTS.md` with verified facts. Record any remaining `UNVERIFIED` result and the acceptance it affects.

If neither encoding verifies on diana, stop the contract and message-library tickets and report the observed blocker. If only the script path works, use it for deployed contract validation and show that mode in the demo. T-08's real browser write remains open. Use the timeboxes in `EXPLORATION.md` and keep the ABI stable.

## T-03 to T-05. Contract, deployment and shared bytes

### T-03. ShotLog contract and tests

- [ ] Create `contracts/IQorePQC.sol`, `contracts/ShotLog.sol`, `test/ShotLog.t.sol`, `test/ShotLogInvariant.t.sol`, `test/mocks/MockPQCVerify.sol` and `test/mocks/MockPQCKeyStatus.sol`. Install the mock runtime with `vm.etch` at the two reserved addresses, then configure mocks at those addresses. The verify mock must distinguish the key, signature and exact message so a test fails if action, account, contract, nonce, head or signed fields change.
- [ ] Implement `commitPlan`, `submitRun`, `attest`, the three message views and `getRun` with the exact state, events and custom errors from `CONTRACT_SPEC.md`. Set `chainId` from the constructor's Cosmos ID string. Each view returns the full prefixed verifier bytes under D-19. Check plan ownership, prior block, and outcome-specific result rules. Store the key hash and increment the shared nonce once per action. `nextRunId` starts at 0 and holds the last assigned ID, with the first run assigned 1. Compute the head with `keccak256(abi.encode(runId, manifestHash, resultHash, outcome, prevHead))`. Use `PrecompileUnavailable` for unavailable returns and export the app ABI to `app/src/lib/shotlogAbi.ts`.
- [ ] Assert `chainId()` reads `"qorechain-diana"` and `nextRunId()` reads `0` after deployment and `1` and `2` after the first two submissions. Assert all three views return the same prefixed bytes passed to the verifier. Test success, events and all errors. Assert failed calls leave nonce, runs, plans, counts and heads unchanged. Fuzz hashes, run IDs and accounts. Run all seven invariants. Scope the balance invariant to calls through ShotLog during the handler test and describe that scope in the threat model.
- [ ] Run `forge build`, `forge test`, `forge fmt --check`, `forge coverage` and `forge snapshot`. Show over 90 percent line coverage for `ShotLog.sol`. Pass the exact tested source revision to T-12.

### T-04. Deploy to diana

- [ ] Create `scripts/Deploy.s.sol` using the T-02 compiler target. Open an unscoped deployment window with a slot and native value plus `gasLimit × feeCap` budget for each planned transaction, rounded up per transaction to uqor. Wait for the window to confirm, then refresh the EVM nonce and sign the replay-protected deployment for `9800`. Pass `"qorechain-diana"` as the constructor's Cosmos ID string.
- [ ] Require `chainId()` to return `"qorechain-diana"` and `nextRunId()` to return `0` before the first run. Record the address, block, receipt hash, compiler settings and source revision in `deployments/testnet.json`. Replace or close the deployment window and open ShotLog-only windows for the demo accounts. Verify the target list, refresh the EVM nonce after each open and capture the public evidence. The project owner adds the deployment reference to the fest page. [Builder FAQ](https://build.qorechain.io/faq).

### T-05. Fingerprint and message library

- [ ] Create `app/src/lib/canonical.ts`, `hash.ts`, `manifest.ts` and `message.ts`. Define `canonicalizeCircuit(bytes: Uint8Array): string`, `canonicalizeCounts(input: unknown): string` and `canonicalizeManifest(manifest: RunManifest): string`. Share a validated `Counts` type (`Readonly<Record<string, number>>`) with T-10. Accept a nonempty counts object with equal-width bitstrings and non-negative safe integers. Hash canonical UTF-8 bytes with keccak256. Use `shotlog-manifest-1`, sorted nested keys, safe integers and the exact evidence states. Keep probability values as decimal strings. Use the pre-run fields listed in the architecture to hash a plan.
- [ ] Implement `buildSigningData(action: SigningAction): Uint8Array | string` for the inner wallet payload and `buildExpectedMessage(action: SigningAction): Hex` for the full verifier bytes. Prepend the UTF-8 `qorechain-msg-v1|qorechain-diana|` once for the verifier under D-19. `SigningAction` carries contract, signer, nonce, action-specific fields and the current author head for submit. Use the same helpers and T-02 encoding in the browser and testnet tooling.
- [ ] Write `test/vectors.json`, `test/ShotLogVectors.t.sol` and matching Vitest cases. Grant Foundry read access to that fixture. Cover equivalent LF and CRLF circuits, changed content, empty and invalid UTF-8 input, counts with mixed leading-zero keys, malformed counts, manifest null seed and evidence, and all three action messages. Compare the full expected message bytes in both languages. Use the actual account nonce and head at the chosen block when checking a vector against a deployed `expected*Message` view.
- [ ] Add `test/ShotLogSignatures.t.sol` and `app/scripts/pqc-fixture.mjs` for real ML-DSA-87 test signatures. The fixture makes an ephemeral local key in memory, verifies the signed and altered messages, and returns only public test material to Foundry. Run `forge test --ffi --match-contract ShotLogSignatures` explicitly. If FFI is unavailable, record the skip and run it on a capable host before final release. Local tests are separate from evidence about real precompiles.

## T-06 to T-11. Build the browser flows

### T-06. App shell and QoreX connection

- [ ] Build the `/`, `/submit`, `/run/:idOrHash`, `/history` and `/about` skeletons under `app/src/pages/`. Add `app/src/lib/config.ts`, `chain.ts` and `qorex.ts`. Use the checked `deployments/testnet.json` for the address and block. Link QoreX installation. Tell users to tap the extension popup version number seven times to enable Developer mode, then choose **Switch to testnet (diana)**. Keep the phone HTTPS instructions and show the T-00 sender. [QoreX extension guide](https://docs.qorechain.io/qorex/browser-extension/).
- [ ] Discover QoreX by its EIP-6963 identity or the QoreX injection. List the QoreX native accounts and accounts offered by the selected EVM provider. Compare their decoded 20 bytes. Before each write confirm exact chain and account, even in clients that do not emit change events. Test missing wallet, wrong chain, rejected connection, wrong provider, account mismatch and reconnect. Verify a real testnet connection showing both the `qor1` and `0x` forms.

### T-07. Readiness panel

- [ ] Build `app/src/components/Readiness.tsx` and `app/src/lib/rest.ts` against the T-02 payloads. Report key registration, algorithm, proof, scoped window live status, remaining blocks, slots and value, and QOR balance. Keep integer-unit conversions exact. Provide the relevant guide, wallet action or faucet link per failing row. Check the reviewed fallback if REST is unavailable.
- [ ] Test stale requests after account changes, timeout, invalid response and exhausted or out-of-scope windows. Capture three real screenshots for no key, key without window and ready. If the browser cannot determine readiness accurately, keep the unavailable state visible and list the missing acceptance evidence.

### T-08. Submit a run

- [ ] Build `app/src/pages/Submit.tsx`, `app/src/lib/write.ts` and `errors.ts`. Validate the file inputs, shot count and outcome before hashing. Keep the circuit file under the app's 1 MB limit. For Completed, require a result and stop signing if counts and shots disagree. For Failed or Aborted, accept an absent result under the T-05 decision. Show the fingerprints, copyable canonical manifest and readable signing fields.
- [ ] Read the contract nonce, author head and registered key. Compare the locally built full message with `expectedSubmitMessage`, then sign the inner payload with QoreX and verify the signature. Re-read chain, account, ShotLog nonce, head and key just before sending. Invalidate the signed intent on edit. Share the write stages with T-10.
- [ ] Use the T-00 sender for the outer transaction. Check the window's scope, slot and `gasLimit × feeCap` budget. After any open or replacement confirms, refresh the EVM account nonce before signing for `9800` with replay protection. If wallet approval opens the window, use the tested wallet flow that signs with the resulting nonce.
- [ ] Show waiting for wallet, signing, signature verification, sent with hash, confirming, confirmed and failed. Add and test the `nonce too low` and EIP-155 replay-protection messages in `app/src/lib/errors.ts` alongside the contract errors and window refusals. Treat `BadSignature` as a separate contract error. Retain the hash after a receipt timeout. Use `RunSubmitted` from a successful receipt to navigate. Test rejected approval, stale signing, duplicate click and reverted receipt. Capture a real browser submit hash and explorer link. [Deployment error guide](https://docs.qorechain.io/getting-started/deploy-in-5-minutes/#common-errors).

### T-09. Run page and file verification

- [ ] Build `app/src/pages/Run.tsx`. Accept a positive decimal run ID or exact 32-byte transaction hash. Resolve a hash through a successful receipt with a `RunSubmitted` log emitted by this deployment. Read `getRun` and `plans` to show the hashes, author, block and timestamp, outcome, key hash, attestation counts and blocks between the plan commitment and run. Keep the page readable without a wallet.
- [ ] Use T-05 for local file checks. Compare counts with `resultHash`. Check the manifest against `manifestHash`, then use an authenticated manifest's circuit hash as the reference for a circuit check. With missing reference material or an absent run result, explain what the reader can verify. Test correct files, a content-byte edit, allowed whitespace normalization, missing manifest, forged manifest and wrong-contract receipts.
- [ ] Confirm no file bytes are sent across the network. Verify keyboard labels, visible focus, copyable full hashes, non-color status text, 4.5:1 text contrast in both themes, and the 390 px and 1280 px layouts. Benchmark the PRD's 5 MB hashing target of under one second separately from the circuit-picker size cap.

### T-10. Attest and compare replica counts

- [ ] Use `app/src/components/Attest.tsx`, `app/src/lib/agreement.ts` and T-08's write path. Confirm the run is Completed, the signer differs from the author, and `attested(runId, signer)` is false. Compare the supplied original counts file hash with the on-chain result and stop on a mismatch. Sign the explicit user-selected verdict and replica fingerprint with `expectedAttestMessage` parity. Refresh the page counts after confirmation.
- [ ] Define `compareCounts(original: Counts, replica: Counts): AgreementResult`. Use the architecture's TVD and sampling bound at `delta = 0.01`. Return `cannot certify` when the bound exceeds 1. For certifiable inputs, use `consistent` when TVD is within the bound, then the pooled two-sample chi-square test at `p < 0.01`, with remaining results `inconclusive`. Document deterministic cell pooling and report when a valid test cannot be calculated. Handle zero totals, different widths and probability-only data explicitly.
- [ ] Run the seeded 1,000-pair Vitest simulation. Require at least 990 consistent same-distribution pairs at 4,000 shots and zero consistent pairs in the designated TVD 0.2 experiment. Test the 20-qubit, 1,000-shot bound and the worked pooled chi-square example. Prove author and duplicate refusals, and capture real attestations from the two funded replicators for FR-6.

### T-11. History and author chain

- [ ] Build `app/src/pages/History.tsx` and use T-06 `chain.ts` for log reads. Query only the deployment from its recorded block, using bounded chunks after checking the actual RPC limit. Use a common end block, deterministic ordering and deduplication. Aggregate `Attested` logs by run ID and show the newest runs first. Distinguish empty history from partial or unavailable results. Test chunk boundaries, duplicate logs and retry behavior.
- [ ] Recompute the author chain using the exact ABI encoding from T-03 and compare it with the events and current head at the same block. Link the previous submitted run and show a warning for a missing or inconsistent link. Test interleaved authors and omitted events. Keep the run-page verification and previous-run link if the history listing is cut.

## T-12 to T-15. Audit and deployed evidence

### T-12. QCAI stage one

- [ ] A human runs QCAI with the Ethereum EVM/Solidity setting on the T-03 revision and saves a dated report in `docs/audit/`. Record the revision and setting. Create `docs/AUDIT.md` with one row per finding marked open, including its source and reproduction or test notes. [Builder FAQ audit requirements](https://build.qorechain.io/faq#qcai-audit-post-quantum-dapp-track).

### T-13. Resolve audit findings

- [ ] Add a named regression test for each fix, or document why the finding is a false positive. Resolve every row. If contract code changes, rerun Foundry checks and obtain approval for any ABI change. Open a fresh unscoped window, refresh the EVM nonce after it confirms, and redeploy using T-04. A scoped window refuses creation. Record the deployment and replace the deploy window with scoped windows for the new address. Update app and project links and preserve the earlier address as historical evidence.

### T-14. QCAI stage two

- [ ] A human reruns the same setting after the findings are addressed. Save the second dated PDF and explain which code calls both precompiles, what the calls protect and which tests demonstrate it. The FAQ says EVM quantum readiness may be unscored. Link `docs/AUDIT.md` from the README and the project's How it's made field. [Builder FAQ audit requirements](https://build.qorechain.io/faq#qcai-audit-post-quantum-dapp-track).

### T-15. Real chain scripts and evidence

- [ ] Add `app/scripts/testnet.ts` and a documented `evidence:testnet` npm command using the T-05 library and final deployment record. Check chain `9800` and the contract address. For each ShotLog-only window, budget a slot and native value plus `gasLimit × feeCap` for every planned call, including deliberate reverts that pass admission. Convert each maximum charge to uqor and round it up before summing to size `max-value`. Refresh the EVM nonce after each open or replacement and sign replay-protected transactions for `9800`. Distinguish stale EVM nonce and EIP-155 refusals in logs. [Window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).
- [ ] Capture receipts for registration and hybrid send from H-4, deployment, scoped window, plan commit, a completed run with the plan in an earlier block, a Failed run, consecutive runs with matching heads, and attestations from the distinct accounts using `ATTESTER_KEY` and `ATTESTER_2_KEY`. Record actual gas for `commitPlan`, `submitRun` and `attest`. Confirm at least eight distinct transaction hashes in `docs/evidence/README.md`.
- [ ] On the final deployment, run the negative cases in `TEST_PLAN.md` and the evidence table. Cover tampered, replayed, stale-head and other-account signatures, self-attestation, no window, a window-opening request without the PQ signature, and a send to a team-controlled target omitted from the scoped window. Assert the decoded reason from the relevant contract or admission layer. Compare a history with one missing record against the full sequence fetched from events. Record real hashes where available and exact sanitized refusal output for rejections before inclusion. Save real REST responses and readiness screenshots alongside the ledger.

## T-16 and T-17. Release and submission

### T-16. README and final docs

- [ ] Finish `README.md`, `docs/THREAT_MODEL.md` and `AI_USAGE.md`. Keep a genuine AI usage entry as each ticket runs. Explain what a signed fingerprint and block prove, the limits of plan and replication claims, how to get the shared manifest and files, and whether the demo used a real simulator or hardware run. Record the actual wallet or script mode. Add clean-clone commands, credits, deployment metadata, code and evidence links, and the audit pointer. Verify related-work citations before making public claims about the research.
- [ ] Check the README, `CONTRACT_SPEC.md`, PRD §2b item 2, D-13, `HANDOFF.md` and `DEMO_AND_SUBMISSION.md` narration against the threat model. Keep claims limited to checking the submitted sequence against the recorded head. Runs never submitted leave no trace.
- [ ] Have someone who did not write the project run the README on a clean clone. Re-run `forge build`, `forge test`, `forge fmt --check`, `forge coverage`, the explicit FFI suite, `npm --prefix app test`, and `npm --prefix app run build`. Review `npm --prefix app audit`, the manual UI checklist and the PRD's three-second first-load target. Confirm all recorded evidence matches the audited deployment revision, and check docs for plain wording and broken links.

### T-17. Static HTTPS deployment

- [ ] Publish the tested static build with SPA routing for direct `/run/:idOrHash` links. Check a real testnet wallet connection and a deep link after reload. Add the URL to the README and project page. If public hosting is cut, document the local workflow and prove the demo using it.

### Human submission checks

- [ ] Rehearse the [demo](../../DEMO_AND_SUBMISSION.md) with the scoped window, a valid signed run, original and changed file verification, another account's attestation and one recorded rejection. Record a video up to 3:00 showing the actual mode and explorer evidence. Prepare a 16:9 featured image at least 1200 × 675 and within 5 MB using the pack's accepted formats.
- [ ] Re-read the live Rules and FAQ. Check the public repo and MIT licence, both audit PDFs, audit links, three member registrations, correct project addresses and deployed URL if used. Tick only features and libraries used. Use the scaffold notes for anything verified by hand. Update How it's made, upload the video and featured image, and run Check again before the project locks. [Fest Rules](https://build.qorechain.io/rules), [Builder FAQ](https://build.qorechain.io/faq).

## Stretch and cut order

### T-18. In-browser simulation

- [ ] If P0 is green before the freeze, implement the documented OpenQASM 2 gate subset and cap simulation at 10 qubits. Compare against supplied counts authenticated against the on-chain hash. Label simulator output and keep attestation choice explicit. Test supported gates and unsupported input with known circuits.

### T-20. Plan commitment UI

- [ ] Use the shared plan encoder, `expectedPlanMessage` and T-08 write stages. Confirm `PlanCommitted` from this deployment, allow authors to attach their earlier plans, and test that the same-block or wrong-owner case displays the contract's reason. The contract and T-15 plan evidence ship regardless of this page.

History filters are stretch work. Use the indexed author field for author filtering and require an authenticated manifest to filter by backend. Follow the PRD cut order if time runs short. Cut the plan commit UI first, then public hosting, then the history listing, then the attest UI. Preserve the run page, contract, tests, evidence, both audit reports, README and video. Any cut affecting a P0 browser acceptance is recorded explicitly along with the actual demonstrated workflow.
