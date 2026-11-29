# Research notes and sources

Read on 27 November 2026. "Page says" means taken from the page text, not tested.

## QoreChain signing facts (docs.qorechain.io post-quantum-signing)

- ML-DSA-87: public key 2,592 bytes, signature 4,627 bytes. ML-KEM-1024: public key and ciphertext 1,568 bytes.
- Transaction PQ signing bytes v2: `"qorechain-pqc-hybrid-v2" || BE64(len chainId) || chainId || BE32(len B0) || B0 || BE32(len A) || A`. Both public networks use v2.
- Proof of possession message: `qorechain-pqc-pop-v1|<chain-id>|<algorithm id>|<address>|<public key hex lowercase>`, algorithm id 1.
- Key derivation: `seed = SHAKE-256("qorechain:pqc:v1|" + cosmosAddress + "|" + mnemonic)`, then `mldsa.keygen(seed)`. A key from the old bridge derivation (`shake256(mnemonic)`) signs validly but will not match the registered key.
- `sign()` is deterministic FIPS 204 (32 zero bytes of randomness). Hedged signing is opt-in.
- Message signing (QoreSign): ADR-36 plus ML-DSA-87 over the string `"qorechain-msg-v1|" + chainId + "|" + data`. Shared vectors live in `vectors/qoresign-v1.json` in the qoresign repo. The layout of the hybrid message signature is not described on the pages we read.
- Not stated anywhere we read: whether a FIPS 204 context string is used, and how pqcVerify treats the message. FIPS 204 pure signing encodes the message as `0x00 || len(ctx) || ctx || message` with an empty context by default (OpenSSL 3.5 docs). T-02 must test with the real precompile.

## QoreX facts (qorex-integrations page, ship-weeks-helper, fenestella, Postmark READMEs)

- EVM provider announced by EIP-6963 with rdns `network.qore.qorex`. Native lane at `window.qorex.native`. ship-weeks-helper also reads `window.qorex.evm`.
- Native methods listed: `enable`, `getKey`, `signAndBroadcast`, `listAccounts`. `signDirect` and message signing were listed as planned, while the builder FAQ and Postmark use `signArbitrary`. Treat `signArbitrary` as present but verify with `capabilities`.
- Amino signing is refused by design.
- The 0.3.x integration notes described older wallet limits. The current QoreX guide documents `eth_sendTransaction` on diana. Confirm the installed build and scoped send behavior in T-00. [QoreX dApp guide](https://docs.qorechain.io/qorex/dapp-integration/).
- The extension can switch to diana in Developer mode. Tap the version number at the bottom of the popup seven times, then choose **Switch to testnet (diana)**. The phone app has **Use testnet (developers)**. [QoreX extension guide](https://docs.qorechain.io/qorex/browser-extension/), [QoreX dApp browser](https://docs.qorechain.io/qorex/dapp-browser/).
- QoreX may auto-reconnect a different account than the one you funded, and the EVM provider may expose a different account than the native lane. List accounts and refuse to proceed on a mismatch. `wallet_revokePermissions` with `{ eth_accounts: {} }` can force a re-pick.
- The testnet REST API sends no CORS headers (ship-weeks-helper).
- Encode SDK composer output with the registry before `signAndBroadcast`.
- A window on a coin-118 (Cosmos style) account does nothing. Use coin-60 accounts.
- `@qorechain/qorex-wallet-mock` and `@qorechain/qorex-synpress` exist for end-to-end tests and sign for real.

## Reference projects (all on qorechain-diana)

| Project | Useful for |
|---|---|
| ToluEnoch/Postmark | 126 Foundry tests with real ML-DSA-87 signatures through FFI, byte-for-byte checks of app messages against the deployed contract, local signer, nonce and address binding. Deployment gas 3,389,585 |
| JahanzaibMohsin9/pq-permit | the finding that the window does not protect signatures |
| angelraph/fenestella | window request flow, exposure classification (`wide open`, `scoped`, `sealed`), `openEvmWindowMsg` and `closeEvmWindowMsg` from the SDK |
| agusher21/ship-weeks-helper | QoreX provider handling, broadcast with encoding, account mismatch handling |
| MariaSherlin-A/steal-this-vault | not read in detail |

Learn from these. Do not copy code. The fest disqualifies copied projects, and ShotLog needs its own message format and contract.

## Papers and standards

- Gidney, arXiv 2505.15917 (21 May 2025): 2048-bit RSA in under a week with under one million noisy qubits.
- Babbush et al., arXiv 2603.28846: secp256k1 estimates above. Mitigations: stop reusing exposed keys, commit-reveal, migrate to PQC.
- Haener et al. (IonQ), arXiv 2609.05625: 19,397 physical qubits, 25.7 days per attempt, success per attempt 40.7 percent (rigorous bound) or 63.3 percent (heuristic).
- NIST IR 8547 (October 2026): classical signatures deprecated after 2030, disallowed after 2035. ML-DSA-87 is category 5.
- Koester et al., "Works on my QPU", reproducibility (arXiv 2607.08348): 24.4 percent of 127 sampled papers share code, 64.5 percent of those failed to run cleanly, 13.4 percent gave a full environment spec, 2.4 percent fully specified hardware.
- Kourousias et al., arXiv 2610.09931, "Sufficient quantum provenance": layout, routing, gate noise, readout error and angle bias change the output distribution. Sampler seed does not.
- csnp/qbom (Apache 2.0): records environment, circuit hash, transpilation, hardware calibration, shots, job id and result hash as local JSON. It does not sign or anchor records. This is the gap ShotLog fills.

## What this means for ShotLog's manifest

The manifest the author hashes should list: circuit hash, SDK and package versions, backend name, calibration snapshot reference, layout and routing settings, shot count, job id, timestamps, and a pointer to raw data. Do not list the sampler seed as required. Keep the manifest JSON off chain and store only its hash on chain.

## Second research pass (27 November 2026, evening)

### How the chain checks ML-DSA signatures (qorechain-sdk pqc.rs, versions 0.5 to 0.6, Rust)

- The SDK signs and verifies with an empty context string and passes the raw message bytes straight to the signer. There is no domain prefix or framing in this layer.
- `pqc_sign` is deterministic (32 zero bytes of signing randomness). The current signing guide corrects the older SDK comment about hedged signatures and documents that both FIPS 204 forms verify. ShotLog uses deterministic signing for repeatable fixtures. T-00 checked deterministic signatures on the diana precompile. [Signing guide](https://docs.qorechain.io/developer-guide/post-quantum-signing/#deterministic-signing-default).
- Sizes: public key 2,592, secret key 4,896, signature 4,627 bytes.
- The hybrid transaction extension is `/qorechain.pqc.v1.PQCHybridSignature` in `TxBody.extension_options`, fields algorithm_id (1), pqc_signature (2), pqc_public_key (3), protobuf encoded. A JSON-encoded version was rejected at CheckTx.
- T-00 verified deterministic ML-DSA-87 with an empty context over plain and QoreSign-prefixed data. It rejected a signature when the bytes changed. T-02 still checks the actual QoreX transport and the registered account's signature. [Spike log](spike-log.md#diana-reads).

### Where Ethereum is heading (for context and the README "Related work")

- EIP-8051 proposes two ML-DSA verify precompiles at 4,500 gas, for NIST level II (ML-DSA-44) only, with one FIPS 204 variant and one Keccak-based variant that deviates from FIPS 204. QoreChain's precompile is ML-DSA-87 (level V) and costs about 85,000 to 90,000 gas. Different design points. ShotLog keeps all verification behind one internal function so a different verifier could be swapped in at redeploy.
- Not read in full: EIP-8355, EIP-8164, the Ethereum Foundation post on EIP-8051 and 8052, and a paper on quantum-resistant timestamping for open science (AUT repository). They appeared in search and are listed as further reading only.

### Provenance state of the art

- Peltonen, Stirbu, Mikkonen, Pautasso, "Toward Standardized Quantum Provenance" (arXiv 2608.08272): surveys 15 platforms. Compilation provenance is weakest. Calibration is often "current at retrieval" instead of linked to the execution. Software versions and retrieval timestamps are usually left to the application. Counts, probabilities and derived estimates must stay distinct (IonQ returns probabilities, and counts are derived as round(p times N)). Its record has per-attribute evidence states: provider_supplied, aggregator_normalized, provider_passthrough, derived, application_captured, unavailable, not_applicable, not_verifiable. Calibration association types: provider_linked, configuration_linked, timestamp-matched, nearest-available, current_at_retrieval.
- Keita and Homan, "Computer Science Conferences Should Require Nonrepudiable Experimental Results" (arXiv 2605.08586): defines experiment nonrepudiation. Their reference tool signs a digest of code, config, hardware fingerprint and metrics, but relies on one RSA signing service, and their own threat model lists selective reporting and service compromise as open risks. Their recommendations that a chain can do better: hash-chain entries so insertion, deletion and reordering show, record failed and interrupted runs, commit the plan before the run, federate attesters, disclose limits.
- Kourousias et al. (arXiv 2610.09931): layout, routing, gate noise, readout error and angle bias change the outcome law, the sampler seed does not.
- Statistics: TVD(p,q) = 1/2 sum |p(x) - q(x)|. The Hoeffding union bound needs n >= ln(2K/delta) / (2 eps^2) shots for sup-norm accuracy eps over K outcomes (Bisicchia et al., arXiv 2606.16965). A chi-square test needs expected counts of at least 5 per cell. The pytest-quantum docs list minimum shot values that do not match their own formula, so we do not use their numbers. ShotLog derives its agreement threshold from the Weissman L1 inequality instead (see docs/ARCHITECTURE.md) and tests it by simulation.

### What no existing tool does (as far as the searches showed)

- QBOM and QProv-style records are unsigned and live off chain.
- K-Veritas signs with a single service key and has no public ledger.
- Nothing found combines a post-quantum signature, an on-chain time, an author-side hash chain, optional pre-run plan commitment and third-party replica attestations for quantum results. This is a statement about what the searches found, not a proof that nothing exists. The README must say "we found no".
