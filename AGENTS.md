# AGENTS.md

Rules for the coding assistant. Read this first in every session.

## What we are building

ShotLog, a ledger for quantum experiment results on the QoreChain testnet (qorechain-diana). A researcher signs a run with a post-quantum key (ML-DSA-87). The contract checks the signature with the pqcVerify precompile and stores the run fingerprint. Other people can countersign that they reproduced the run.

Fest category: Post-Quantum dApp. Submission deadline: 2 December 2026, 23:59 UTC.

Before writing code, read docs/PRD.md, docs/ARCHITECTURE.md, docs/CONTRACT_SPEC.md, docs/APP_SPEC.md, docs/API_CONTRACTS.md, docs/TEST_PLAN.md, docs/reference/RESEARCH.md and docs/TASKS.md. docs/DECISIONS.md and docs/GLOSSARY.md explain choices and terms.

## Session rules

1. Do one ticket per session. The prompt names it. Stop when its "Done when" line is true and give a short summary of the diff.
2. Research and trial and error are allowed as described in docs/EXPLORATION.md. Never invent chain facts. Endpoints, addresses, ABIs, message formats, fees and limits come from docs/API_CONTRACTS.md. If something is missing, stop and ask. If you have to assume, mark the line UNVERIFIED and add a check that runs against testnet.
3. Run the build and the tests before saying a ticket is done. Show the commands and their output.
4. Commit once per ticket with a plain message that says what changed. Do not commit empty or formatting-only changes. The fest feed ignores them.
5. Never ask for, read, print or commit a private key or seed phrase. Keys live in .env, which is gitignored. Testnet only. No mainnet code paths.
6. No fake data in the app. Mocks are allowed only in test files and must be named as mocks. The UI shows real chain state, or a clear empty or error state.
7. Do not add a dependency without saying why in the commit message. The README must credit every scaffold, template and library taken from the QoreChain kits.
8. Stay inside the ticket's scope. If you find a bug elsewhere, write it in docs/NOTES.md and carry on.

## Code style

- Write it the way a careful person would. Small functions, plain names, no extra layers.
- Comments explain why, not what. No banner comments, no emoji, no commented-out code.
- TypeScript strict mode. No `any` unless a comment says why.
- Handle errors where they happen and tell the user what to do next.

## Solidity rules

- `pragma solidity 0.8.24`. Foundry for build and tests.
- Write precompile addresses in lowercase. Solidity rejects mixed-case addresses it reads as a bad checksum.
- Use the IQorePQC interface from docs/API_CONTRACTS.md. `pqcKeyStatus` returns four values. Decode all four.
- Require `registered`, `algorithmId == 1` and `possessionProven` before trusting a key.
- Verify against the key the chain has registered for the sender. Never accept a public key from the caller.
- Never send value to a precompile.
- Sign deterministically only so tests and signing fixtures produce reproducible bytes.
- The contract ABI is fixed by docs/CONTRACT_SPEC.md. Do not add, rename or remove functions, events or errors without asking.
- No owner, admin, pause or upgrade path. Custom errors. Checks, then effects, then interactions.
- Unit tests use mock precompiles placed with `vm.etch` at 0x...0a01 and 0x...0a02, and the mocks are named as mocks. Real behavior is proven by scripts against diana.

## Frontend rules

- React, Vite, TypeScript, viem. The browser uses QoreX only, found through EIP-6963 and `window.qorex`. T-00 settles the browser sender at the Saturday 18:00 IST gate. To approve a separate same-account EVM sender, update this rule and D-11 in `docs/DECISIONS.md` together with the testnet evidence. QoreX remains the browser's ML-DSA signer.
- Check that the chain id is 9800 before any write.
- For QoreX EVM writes, submit the exact reviewed transaction through the EIP-1193 provider and let QoreX open its per-transaction authorisation window during approval when needed. Never require a pre-opened window in the dApp. Preserve the destination, calldata, zero-value, gas and fee review, and verify the mined transaction against the review. Never request a broad standing window.
- Every transaction shows its state: waiting for wallet, sent, confirmed, or failed with the decoded reason.
- No backend server. The app reads the chain directly.

## Writing rules

Docs, README, comments and commit messages use plain sentences. No em dashes. No marketing words such as leverage, seamless, robust or transformative.

## Done means

The build passes, the tests pass, the ticket's "Done when" line is true, the change is committed, and the docs are updated if behavior changed.
