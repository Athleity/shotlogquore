# Demo, video and submission pack

## Video (max 3:00, required)

Record a screen with voice. 1080p. Say plainly what is real. Keep the explorer visible when a hash appears.

| Time | Screen | Words (adapt, do not read stiffly) |
|---|---|---|
| 0:00 to 0:20 | Title card, then a notebook screenshot | Quantum results travel as screenshots. Later nobody can prove who ran what, or when. A classical signature will not hold up for years. |
| 0:20 to 0:50 | App readiness panel on a fresh account | ShotLog needs a post-quantum key and a scoped EVM window. Here is the fix for each missing piece. |
| 0:50 to 1:40 | Submit flow | Pick the circuit and counts. These are the fingerprints. QoreX signs with ML-DSA-87. The contract checks it with the pqcVerify precompile. Here is the transaction on the explorer. |
| 1:40 to 2:10 | Run page, drop files and follow the previous run link | The reader drops the files. Match. Change one content byte. Mismatch. The link lets us check the sequence of submitted runs. Runs never submitted leave no trace. |
| 2:10 to 2:40 | Attest, then a terminal with attack output | A second account says it reproduced the run. Attacks using only a classical key are refused. |
| 2:40 to 3:00 | Repo, README, audit files | What is proven, what is not. Audit reports are in the repo. |

Use a real hardware run if a team member can do one (Rigetti and IBM access exists on the team), and say which backend. Otherwise say it is a simulator run.

## Cover image

16:9, at least 1200 x 675, JPG, PNG or WebP, up to 5 MB. Project name, one line, a simple diagram of "sign, verify on chain, check files". No logos that belong to others.

## Project form text (draft, edit before use)

- Name: ShotLog
- One line: A signed, dated, replicable record of quantum experiment results, verified on chain with ML-DSA-87.
- Description: Authors sign the fingerprint of a quantum run (circuit, settings, counts) with a post-quantum key. The ShotLog contract checks the signature with the pqcVerify precompile, using the key registered for the sender. Other people can attest that they reproduced the result. Readers can drop the original files into the app and see whether they match. Only hashes go on chain. It proves who signed and when, not that the experiment ran on the claimed hardware.
- How it's made: Solidity 0.8.24 contract calling pqcKeyStatus and pqcVerify, scoped EVM authorisation window, key registration with proof of possession, React and viem app talking to QoreX, Foundry tests with real ML-DSA-87 signatures, QCAI audit in two stages (see docs/AUDIT.md in the repo), built with AI assistance (see AI_USAGE.md).
- Kits to tick: only those in package.json (expected: @qorechain/sdk, @qorechain/evm, @qorechain/qorex-types, create-qorechain-dapp; add @qorechain/pqc only if really imported).
- Addresses: the qor1 addresses of the test accounts that made the evidence transactions.
- Category: Post-Quantum dApp. AI-native option: tick. Country: where most of the team lives.

## README outline

1. One-paragraph description and a screenshot.
2. What it proves and does not prove.
3. How it works (diagram from ARCHITECTURE.md).
4. Run it: prerequisites, install, env, build, test, deploy, run app. Commands that work on a clean clone.
5. Live deployment link, contract address, explorer link.
6. QoreChain features used, with file paths.
7. Evidence (link to docs/evidence/README.md).
8. Security: threat model, audit (link docs/AUDIT.md), limits.
9. Related work: QBOM (local, unsigned), K-Veritas (single signing service), the cross-provider provenance paper, Ethereum's ML-DSA precompile proposals. Say "we found no tool that combines these", never "the first".
10. Credits: scaffold, kits, libraries. Licence.
11. AI use (link to AI_USAGE.md).

## AI_USAGE.md rules

Fill with real entries as work happens: tool used, what it produced, what humans checked or changed, mistakes it made. The Best AI-Native prize reads this. Do not write it all on the last day.

## Final checks on 2 December (IST, be ready by 18:00)

1. Read the Rules page again for changes.
2. Repo public, MIT licence, README, QoreChain Build GitHub App installed.
3. `docs/audit/` has both PDFs with dates, `docs/AUDIT.md` complete, README and "How it's made" mention it.
4. All three members registered. Project addresses listed. Kits ticked only if in the code.
5. Check button pressed, results green or understood.
6. Video uploaded, cover uploaded (optional), live link works.
7. Last commit pushed and real (not empty). Do not push anything after 05:00 IST on 3 December.
