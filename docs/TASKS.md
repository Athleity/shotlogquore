# Tasks

Two kinds of work. Humans do the H items by hand. Astra does the T items, one per session.

The core contract, static app and operator scripts are available for review. The chain evidence, test coverage and ticket acceptance checks are open. Begin with the [review handoff](../HANDOFF.md).

## How to run a ticket

Send Astra this, with the ticket id filled in:

```
Read AGENTS.md, docs/PRD.md, docs/ARCHITECTURE.md, docs/CONTRACT_SPEC.md, docs/APP_SPEC.md, docs/API_CONTRACTS.md, docs/TEST_PLAN.md and docs/TASKS.md.
Do ticket T-XX only. Do not start other tickets.
When its "Done when" line is true, stop, run the build and tests, and show me the summary and the diff.
If something you need is missing from docs/API_CONTRACTS.md, stop and ask me.
```

Review the diff, run it yourself, then commit if Astra has not. Send the next ticket in a new message.

## Schedule (IST)

Deadline is 3 December 05:29 IST (2 December 23:59 UTC).

| Day | Plan |
|---|---|
| Fri 27 Nov | H-1 to H-6 |
| Sat 28 Nov morning | T-00, T-01, T-02. Decide the browser sender in T-00 by 18:00 IST. |
| Sat 28 Nov afternoon | T-03, T-04, T-05, start T-12 |
| Sun 29 Nov | T-06, T-07, T-08, T-13 |
| Mon 30 Nov | T-09, T-10, T-11, T-14 |
| Tue 1 Dec | T-15, T-17, P1 tickets if P0 is green, feature freeze at night |
| Wed 2 Dec | T-16, video, cover, project form, final checks. Be ready by 18:00 IST. |
| Thu 3 Dec | Deadline 05:29 IST. Do not plan work here. |

## Human tasks

- H-1 Create the public GitHub repo with an MIT licence and an empty README. Install the QoreChain Build GitHub App on it (My space on build.qorechain.io). Commit this pack as the first commit. Only commits from 4 November count, so the repo must be new.
- H-2 All three members finish registration (GitHub, details, X, QoreX on testnet). Each member registers on their own. Create the project from My space, invite the other two by GitHub username.
- H-3 Prepare a coin-60 testnet account for the author and for each of two distinct attesters. Fund each from the faucet using its qor1 address. Fund a separate deployer if needed. Keep a fresh unregistered account for the readiness check. Use accounts that have never held mainnet funds.
- H-4 For each account that will write, register the ML-DSA-87 key as the first transaction, then send one hybrid transaction. Save the hashes in docs/evidence/README.md.
- H-5 Create the project on build.qorechain.io: category Post-Quantum dApp, name, description, plan, the country where most of the team lives (for the Regional Award), tick the AI-native option, add the qor1 addresses used. Update "How it's made" as you go.
- H-6 Post a short summary in the fest Discord: what it does, the category, and the QoreChain features used.

## Tickets

### T-00 Exploration and decision gate (Saturday morning, timebox 4 hours)
Follow docs/EXPLORATION.md. Record the checks in docs/reference/spike-log.md and the project choice in docs/DECISIONS.md. The default is Plan A. At the Saturday 18:00 IST gate, choose the browser sender using the scoped diana transaction results. Prefer QoreX. Consider a separate EVM wallet only if the team approves it and it proves it can send from the same account while QoreX signs the record. If only scripts work, record that T-08 remains open. Update AGENTS.md and D-11 in docs/DECISIONS.md together with the sender decision and evidence.
Done when: the ten Day 0 checks, project choice and browser sender decision are recorded, and AGENTS.md and D-11 agree.

### T-01 Scaffold and hygiene
Run `npx create-qorechain-dapp shotlog` and pick the EVM Solidity or full-stack web template. Record the exact options chosen in docs/reference/scaffold-notes.md. Arrange the folders as in docs/ARCHITECTURE.md. Preserve `.gitignore` and the existing `.env.example` public settings and empty key slots, including `ATTESTER_2_KEY`. Add a CI workflow that runs `forge test` and the app build, and a short README that credits the scaffold.
Done when: a fresh clone builds, tests run (even if empty), and CI is green.

### T-02 Signing and chain spike (gate for T-03 and T-05)
Answer the Unverified list in docs/API_CONTRACTS.md, including the operator window fields needed for deployment and testnet scripts. Verify the T-00 sender result. Build a throwaway page in `spike/` that connects QoreX, calls `signArbitrary` with bytes and with text, and records the public return shape. Extract the 4,627-byte ML-DSA-87 signature and confirm `pqcVerify` returns `true` for the registered public key, signature and prefixed message on diana. Deploy a small Solidity 0.8.24 probe, verify the EVM target and SDK reads, and capture the `nonce too low` and EIP-155 refusal text where observable. Mark any unobserved behavior UNVERIFIED.
Done when: docs/reference/spike-signing.md states which message variant works, shows the signature extraction, lists the real response shapes and cites the T-00 sender decision. The spike code stays in the repo.

### T-03 ShotLog contract and tests
Implement docs/CONTRACT_SPEC.md using the variant chosen in T-02. Set `chainId` to the Cosmos chain ID constructor argument. Test that `nextRunId` starts at `0` and holds the latest assigned ID after each submission. All three `expected*Message` views return the full prefixed verifier bytes under D-19. Run the Foundry mock, fuzz and seven invariant tests in docs/TEST_PLAN.md.
Done when: `forge test` passes, coverage of `ShotLog.sol` is above 90 percent, and the mocks are named as mocks.

### T-04 Deploy to diana
Open a small unscoped deployment window with `max-value` covering `gasLimit × feeCap` and a slot for each planned transaction. Wait for it to confirm and refresh the EVM nonce before signing the replay-protected deployment for chain `9800`. Pass `"qorechain-diana"` to the constructor. Save the address, block, receipt hash and compiler settings to deployments/testnet.json. Add the address to the project page, then replace the deployment window with a ShotLog-only scoped window for subsequent calls.
Done when: the deployed `chainId()` reads `"qorechain-diana"`, `nextRunId()` reads `0` before the first run, and the deployment file is committed.

### T-05 Fingerprint and message library
Implement canonicalisation, hashing, the manifest builder (with evidence states, no floats) and message building for all three actions in `app/src/lib` exactly as in docs/ARCHITECTURE.md and docs/CONTRACT_SPEC.md. Create `test/vectors.json` and make both vitest and a Foundry test read it.
Done when: both test suites pass on the same vectors and the deployed `expectedSubmitMessage` matches the full prefixed TypeScript output for one vector.

### T-06 App shell and QoreX connect
Vite app, EIP-6963 discovery, QoreX connect and chain ID check for `9800`. Link to extension installation. Tell users to tap the extension popup version number seven times for Developer mode and choose **Switch to testnet (diana)**. Follow the T-00 sender policy.
Done when: the app connects to QoreX on testnet and shows the account as qor1 and 0x.

### T-07 Readiness panel
Implement FR-1 with REST reads. Each failing state shows the fix and a link.
Done when: three real accounts show the three states correctly. Save screenshots in docs/evidence.

### T-08 Submit run flow
Implement FR-2, FR-3, FR-4 and FR-11. Use the T-00 browser sender. Check scoped window capacity for native value plus `gasLimit × feeCap`, refresh the EVM nonce after any window open, and sign the outer transaction for `9800`. Add and test the `nonce too low` and EIP-155 replay-protection refusal mappings in `app/src/lib/errors.ts` alongside codes 26, 27 and 28 and all contract errors.
Done when: a real run is submitted on diana from the UI and shown with an explorer link. Save the hash in docs/evidence. Script-only operation leaves T-08 open.

### T-09 Run page and file check
Implement FR-5. Look up by run id or transaction hash.
Done when: dropping the right files shows all matches, and changing one byte shows a mismatch.

### T-10 Attest flow
Implement FR-6 and FR-14 (the agreement suggestion, as a separate tested module `app/src/lib/agreement.ts`, with the simulation test from docs/ARCHITECTURE.md) in the UI and tests against the deployed contract.
Done when: two distinct accounts other than the author attest on diana, and the author and duplicate cases show their errors.

### T-11 History
Implement FR-7 and the hash-chain view of FR-12 from events, starting at the deployment block. The run page links to the previous run and shows a warning if the chain does not verify.
Done when: every run from the deployment block appears with its attestation counts.

### T-12 QCAI audit, stage 1
A human runs the audit at dashboard.qorechain.io/audit with the "Ethereum (EVM/Solidity)" setting and saves the PDF in docs/audit/ with the date. Astra summarizes the findings in docs/AUDIT.md.
Done when: the report is saved and every finding has a row in docs/AUDIT.md marked open.

### T-13 Fix audit findings
Fix each finding or explain why it is a false positive. Add a named regression test for each fix. If the contract changed, open a fresh unscoped window, refresh the EVM nonce after it confirms, and redeploy with the T-04 arguments. Record the new deployment and open scoped windows targeting the new contract.
Done when: every row in docs/AUDIT.md is resolved with a test name or reason, and any redeployment is recorded in deployments/testnet.json and on the project page.

### T-14 QCAI audit, stage 2
A human runs the same setting again after T-13 and saves the second PDF. Finish docs/AUDIT.md: where pqcVerify and pqcKeyStatus are called, what each protects, which tests cover them. EVM settings show "Not scored" for quantum readiness, so say that this is expected.
Done when: both PDFs are in docs/audit/, docs/AUDIT.md is complete, and the README links it.

### T-15 Real chain scripts and evidence
Scripts that run against diana: commitPlan then submit referencing it, submit a Failed outcome run, attest, and the attack attempts using only the classical key (submit with a bad signature, replay a used signature, send to ShotLog with no live window, try to open a window with only the classical signature). Each attempt must fail in the expected way.

Budget the scoped window's `max-value` for each transaction's native value plus `gasLimit × feeCap` in uqor, with enough slots and maximum fees for deliberate reverts that pass admission. Refresh the EVM nonce after every window open or replacement. The scripts sign replay-protected transactions for chain `9800`. Use `ATTESTER_KEY` and `ATTESTER_2_KEY` for separate attester accounts and record their evidence separately. Use the documented refusal mappings to distinguish EVM nonce and EIP-155 errors from contract errors.

Done when: docs/evidence/README.md lists every real hash with one line on what it shows, including the failed attempts.

### T-16 README and final docs
Write the README with setup instructions, proof limits, links to the audit and threat model, and scaffold and kit credits. Finish docs/THREAT_MODEL.md and check AI_USAGE.md. Check the hash-chain wording in the README, docs/CONTRACT_SPEC.md, PRD §2b item 2, D-13, HANDOFF.md and the narration in docs/DEMO_AND_SUBMISSION.md. Correct any claim that the chain reveals runs never submitted. It lets readers check the sequence of submitted records against the recorded head.
Done when: a person who has never seen the project can run the app from the README, and no em dashes or marketing words remain.

### T-17 Public deployment
Publish the static app to a public HTTPS address and add the link to the README and the project page.
Done when: the live link works with QoreX on desktop.

### Stretch (only after P0 is green, and only before the Tuesday night freeze)

- T-18 Replication check: OpenQASM 2 subset parser (h, x, y, z, s, t, cx, cz, rx, ry, rz, measure), statevector simulator up to 10 qubits, total variation distance against the stored counts, prefilled verdict.
- T-20 Plan commit page in the app (FR-13 UI). Cut first if time is short.

## Human closing checklist (Wed 2 Dec)

Cover image 16:9, at least 1200 by 675, JPG, PNG or WebP, up to 5 MB. Video up to 3 minutes. Repo public with licence and README. Every member registered. Project addresses listed. Only kits really in the code ticked. docs/audit and docs/AUDIT.md present. Description and "How it's made" updated with the audit pointer. Final read of docs/reference/fest-rules.md.
