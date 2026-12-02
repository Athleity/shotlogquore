# Architecture

## Components

```
Browser (React + Vite + TS, static site)
  |-- QoreX wallet (window.qorex, EIP-1193 / EIP-6963)
  |      signArbitrary  -> ML-DSA-87 signature over the run message
  |      EVM provider   -> sends the transaction to ShotLog
  |-- QoreChain REST (api-testnet.qore.host): EVM window when the origin is allowed
  |-- QoreChain EVM RPC (evm-testnet.qore.host, chain id 9800): key status, balance, contract reads, logs
  `-- local hashing of the user's files (nothing is uploaded anywhere)

ShotLog.sol on diana
  |-- staticcall 0x...0a02 pqcKeyStatus(sender)   -> registered key
  `-- staticcall 0x...0a01 pqcVerify(pubkey, signature, message)
```

## Stack

| Part | Choice |
|---|---|
| Contracts | Solidity 0.8.24, Foundry, forge-std |
| App | React, Vite, TypeScript strict, viem |
| QoreChain kits | @qorechain/sdk 0.14.0, @qorechain/evm 0.14.0, @qorechain/qorex-types 0.1.0, @qorechain/pqc 0.2.3 |
| Tests | forge test, vitest |
| Node | 24.11.1 in the development and CI checks |

Kits count as detected only when the package name is in a dependency file such as package.json, so keep the real ones there.

## Folder structure

```
contracts/        ShotLog.sol, IQorePQC.sol
test/             Foundry tests, mocks in test/mocks/
scripts/          Foundry deployment scripts
app/              React app
  src/lib/        hashing, message building, chain reads, error decoding
  src/components/
  scripts/        TypeScript evidence and signing fixture tools
docs/             PRD, architecture, API contracts, tasks, threat model, audit
docs/audit/       both QCAI reports (PDF) with dates
docs/evidence/    real diana transaction hashes with a one line note each
deployments/      testnet.json (address, block, tx hash, compiler settings)
```

## Fingerprints and manifest

Both the app and the Solidity tests use these rules, with shared vectors in `test/vectors.json`.

- Circuit text: CRLF to LF, strip trailing spaces on each line, remove trailing blank lines, end with one LF. keccak256 of the UTF-8 bytes is `circuitHash`.
- Counts: a JSON object mapping bitstrings (same length) to non-negative integers. Keys sorted, no whitespace. keccak256 of the UTF-8 bytes is `resultHash`. If a provider gives probabilities only (IonQ does), store them as decimal strings, set `resultKind` to "probabilities", and never present derived counts as measured counts.
- Failed or aborted runs may use zero `resultHash` or attach an error log. `error-log` hashes the UTF-8 log text with line endings preserved. Probability strings are written without trailing fractional zeros.
- Plan: the manifest fields known before the run (circuitHash, backend, shots, software, compilation settings), without result fields. Same serialization. keccak256 is `planHash`.
- Manifest: JSON with sorted keys, no whitespace, and no floating-point numbers (use integers or strings so every language serializes the same bytes). Fields:

```
version            "shotlog-manifest-1"
circuitHash, resultHash
resultKind         "counts" | "probabilities" | "error-log"
backend            { provider, name, kind: "hardware" | "simulator" | "classical" | "other" }
shots              integer
seed               integer or null (optional: it does not change the outcome law)
software           { sdk, sdkVersion, pythonVersion, lockfileHash or null }
compilation        { optimizationLevel, layout, routing } or null
calibration        { reference, association, observedAt } or null
jobId, startedAt, finishedAt     strings or null
title, description              optional public strings, omitted when empty
evidence           map from field name to one of provider_supplied,
                   application_captured, derived, unavailable, not_applicable
```

Why these fields: layout, routing, gate noise, readout error and angle bias change the outcome distribution while the sampler seed does not (arXiv 2610.09931). Compilation and calibration linkage are the weakest part of what providers expose (arXiv 2608.08272), so the manifest records where each value came from instead of pretending it is complete. `calibration.association` takes provider_linked, configuration_linked, timestamp_matched, nearest_available, current_at_retrieval or unavailable. Only the manifest hash goes on chain. The JSON is shared off chain with the files.

Artifact JSON requires unique decoded names within each object and well-formed Unicode. Numbers must represent exact integers from -9,007,199,254,740,991 to 9,007,199,254,740,991. Exact legacy forms such as `1.0` and `1e0` serialize as `1`. Write zero without a minus sign and use decimal strings for probabilities. The parser accepts up to 32 nested arrays or objects and 200,000 keys and values combined. A dense counts file can reach the entry limit before reaching the byte limit. Accepted files retain their version 1 fingerprints.

## Replication agreement rule (used in the app, never on chain)

Counts from two runs differ by shot noise, so equality means nothing on hardware. For two count sets with N1 and N2 shots over bitstrings of length n, with K = 2^n possible outcomes:

- Compute TVD between the two empirical distributions.
- Sampling bound at confidence 1 - delta (default delta = 0.01), from the Weissman L1 inequality applied to each sample: eps = 1/2 * ( sqrt(2 (K ln 2 + ln(2/delta)) / N1) + sqrt(2 (K ln 2 + ln(2/delta)) / N2) ).
- Suggested verdict: "consistent" if TVD <= eps. "inconsistent" if a two-sample chi-square homogeneity test (cells merged until expected counts are at least 5) gives p < 0.01. Otherwise "inconclusive, run more shots".
- The bound is conservative. With many qubits and few shots, eps exceeds 1 and the app says "cannot certify" instead of agreeing. That is honest, not a bug.
- The signer still chooses agree or disagree. The app shows the numbers behind the suggestion. Different hardware can disagree for real reasons, so "disagree" is not an accusation.
- This is our derivation from a standard inequality. T-10 must test it by simulation: 1,000 pairs of samples from the same distribution should be "consistent" at least 99 percent of the time at delta = 0.01, and clearly different distributions (TVD 0.2 or more, 4,000 shots) must not be "consistent".

## Contract design

See docs/CONTRACT_SPEC.md. It has the state, the three actions (commitPlan, submitRun, attest), the author hash chain, errors, events, the exact signed messages and the invariants. Do not design contract details anywhere else.

## Signed message

Exact formats for the three actions are in docs/CONTRACT_SPEC.md. QoreX signs `"qorechain-msg-v1|" + chainId + "|" + data` (data 1 to 4096 bytes, must not start with `qorechain-`). The implementation uses Variant B (ASCII). T-02 verifies the installed wallet's response on diana.

Sign deterministically with ML-DSA-87 and an empty context to produce reproducible bytes. If T-02 cannot get a usable ML-DSA signature out of QoreX, use `@qorechain/pqc` in a script with a key registered to a test account, keep QoreX for key status and the native window transaction, and say so in the README.

## Sending the transaction

For the QoreX extension, tap the version number at the bottom of the popup seven times to turn on Developer mode, then choose **Switch to testnet (diana)**. On the phone, enable Developer mode, choose **Use testnet (developers)** in Settings, and load the public HTTPS page in QoreX's in-app browser. The current guide documents `eth_sendTransaction`. T-00 and T-02 check the installed build. [QoreX extension guide](https://docs.qorechain.io/qorex/browser-extension/), [dApp integration guide](https://docs.qorechain.io/qorex/dapp-integration/).

1. Sign the ShotLog message with ML-DSA-87 through QoreX `signArbitrary`. Verify the signature in the page against the registered key before sending.
2. Use the browser sender recorded at the T-00 gate in `AGENTS.md` and D-11 in `docs/DECISIONS.md`. QoreX is the current policy. A separate EVM wallet is an option at the gate only for the outer EVM send from the same 20-byte account. Sign the replay-protected EVM transaction for chain `9800` after the window is open and the EVM nonce is current.
3. Explicit window open and close messages use the native lane. Use the operator's CLI for a custom ShotLog-only scope. QoreX refuses explicit window-management messages from sites. Its own per-transaction approval may open a window, so the wallet test must check whether the approved scope stays limited to ShotLog. [QoreX dApp integration guide](https://docs.qorechain.io/qorex/dapp-integration/).

The browser flow and the separate operator script path share the same message library. Script mode uses throwaway keys from the operator's ignored `.env` and can supply contract evidence. If the Saturday gate leaves the project with script mode only, the demo states that and T-08 stays open until a real run is sent from the UI.

Postmark also runs a local signer on 127.0.0.1 that re-verifies the exact bytes before signing, and uses FFI in Foundry tests to produce real ML-DSA-87 signatures (`scripts/pqc.mjs`). ShotLog's tests should do the same: mocks for logic, plus a few tests with real signatures made by `@qorechain/pqc`.

## Windows and deployment order

A scoped window refuses contract creation. Use this sequence for the first deployment and for any redeployment after an audit fix.

1. Open a fresh unscoped window. Size its `max-value` for the deployment's `gasLimit × feeCap`. After the window opens, refresh the EVM nonce and then sign the deployment. Use Cosmos chain ID `"qorechain-diana"` as the constructor argument and EVM chain ID `9800` on the transaction. Record the address and block in `deployments/testnet.json`.
2. Open a scoped window with `--allowed-targets <ShotLog address>`. Opening a window replaces the previous one and advances the EVM account nonce. Refresh the nonce again before signing.
3. The precompile calls inside ShotLog are not checked against allowed targets, so only ShotLog goes on the list.

Budget `max-value` for the sum of each planned transaction's value plus `gasLimit × feeCap`, rounded up to uqor for each transaction. Include every deliberate revert that will be admitted and allow a slot for it. ShotLog calls send zero value, so their budget comes from the fee caps. [EVM authorisation window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).

## Testing

- Foundry unit, fuzz and invariant tests with mock precompiles. Invariants: nonce only grows, a run id exists only after a verified signature, one attestation per account per run, the author never attests.
- vitest for hashing and message building, using the shared vectors.
- Real behavior on diana through `app/scripts/` for evidence gathering and `scripts/` for Foundry deployments. Hashes go to docs/evidence.
- P1: Playwright with `@qorechain/qorex-wallet-mock`.

## Environment

`.env` is ignored by Git. The supplied `.env.example` has the public settings, a blank `SHOTLOG_EXPECTED_DEPLOYER` for the deployer's public EVM address, and blank `AUTHOR_KEY`, `ATTESTER_KEY` and `ATTESTER_2_KEY` slots for the local operator CLI. Foundry uses an encrypted keystore for deployment. [Deployment handoff](../HANDOFF.md).

| Name | Value |
|---|---|
| EVM_RPC | https://evm-testnet.qore.host |
| REST | https://api-testnet.qore.host |
| CHAIN_ID | 9800 |
| COSMOS_CHAIN_ID | qorechain-diana |

The app is a static site. For QoreX mobile testing it needs a public HTTPS address.
