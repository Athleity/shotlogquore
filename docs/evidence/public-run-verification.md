# Public verification of Diana runs 1 and 2

The read-only check on 2 December 2026 confirmed both submissions. The browser verifier matched each receipt, transaction and event to the archived run. The reconstructed message matched the deployed signing view and the ML-DSA-87 signature verified locally. A separate read-only call to Diana's `pqcVerify` returned `true` for each signature at its submission block.

## Shared fields

| Field | Observed value |
|---|---|
| Network | `qorechain-diana` with EVM chain ID `9800` |
| Deployment | `0x810fcc10de0171ae0c4277c7233375a67258f389` at block `11111003` |
| Deployment receipt | [Successful contract creation](https://explore.qore.network/tx/0x8f845599e7d152608d28152dbf81559aa12f876e67a86f7548cdf14b05fefe9c) |
| Author and EVM sender | `0xf73b99307691b75776334a8c339198e3b1c115d0` |
| Manifest fingerprint | `0x19735362633b6bcee7f88809137454ca09d3aef0d2b3b06a4c92112bf41a2c83` |
| Result fingerprint | `0x1e4dd5367cf92a598846daeb27f71c5a5146650e45c651c04e7150ecbd91af10` |
| Outcome | `0` (Completed) |
| Plan fingerprint | `0x0000000000000000000000000000000000000000000000000000000000000000` |
| Registered signing key fingerprint | `0xb2b17ac72534cc94b8602fba05a506c99f29e465e77ec066f1543de48d0ae23c` |

Both bordering block snapshots reported a registered 2,592-byte public key with algorithm ID `1` and proof of possession. Its Keccak-256 fingerprint matched the stored and emitted `keyHash`. Both calls to `submitRun` carried zero native value. Each was the sole EVM transaction in its block.

## Receipt and signature evidence

| Field | Run 1 | Run 2 |
|---|---|---|
| Submission transaction | [0x48463e18…7b4318e7](https://explore.qore.network/tx/0x48463e1802f0c1f7591570d5a114e1ea599c0c55125856987a6911057b4318e7) | [0x97cb91d9…66fcf27](https://explore.qore.network/tx/0x97cb91d946ee9907654d2d56c6a67918d81f5bb9a56856a0ae8655fb766fcf27) |
| Submission block | `11113955` | `11134593` |
| Submission block hash | `0x86fff8f0a89bec7b295f96b6b4964d82b549bd72ea8102ec2af2f73a5813bf69` | `0xf360d8b39ee85b6be71afd1e87b387384035cb9317f1f618ea7fc0586de31af1` |
| Parent block | `11113954` | `11134592` |
| Parent block hash | `0x2de6d3498498eb16818f0e7f36eaa9b17f553482596d9ec0a5a7eedf59e1a45f` | `0x502ca01003d559603d0446f14c9434e8b4464ddca01617e2edfa40c2dc6eb300` |
| Timestamp | 1 December 2026 at 23:17:09 UTC | 2 December 2026 at 07:38:56 UTC |
| Receipt and gas used | Success, `650450` | Success, `620123` |
| Transaction and log indexes | `0` and `0` | `0` and `0` |
| ShotLog nonce at submission | `0` | `1` |
| ShotLog nonce at end of block | `1` | `2` |
| Previous author head | `0x0000000000000000000000000000000000000000000000000000000000000000` | `0xaa35598f4e4204783e234aef0474deb0063178717c95b768d4a32516ddc93ff2` |
| New author head | `0xaa35598f4e4204783e234aef0474deb0063178717c95b768d4a32516ddc93ff2` | `0x346ba114fbec39c78ad5905c3f24a4716ce8f704a4438f65b2319cb912bba491` |
| UTF-8 message Keccak-256 | `0x10062b4735f01a96cddcc6e3e95d2db8ae288367a2182c00131e6b5779df0a19` | `0xe27220863d8730c5b86e17d4cc296b03649f0ce21412af9ea772cf6a025380ce` |
| Calldata signature Keccak-256 | `0x96934fb96b76173c0a471fc4ed1bddc8b6eefad0d71ecea0936545dc09ccf615` | `0x070b2d034b69240c8d6493bd516fc05cb9bf8a1dfff7fe66128f12b5163af9a7` |
| Local ML-DSA-87 check | Verified | Verified |
| Historical `pqcVerify` | `true` | `true` |
| Stored attestations at the time of the read | `0` agree, `0` disagree | `0` agree, `0` disagree |

## Reproduce

1. Open the local app on its public verification route and look up run ID `1` or `2` or the corresponding submission hash. The verification panel shows the receipt, reconstructed nonce, signature fingerprint and full signed message. **Download verification report** saves those fields and the stored attestation counts in local Markdown.
2. To check the evidence directly, query the [documented Diana RPC](../API_CONTRACTS.md) for the deployment and submission receipts and the submission transaction. Compare the sender, recipient, `submitRun` arguments and `RunSubmitted` event with `getRun` at the submission block.
3. Query `nonces`, `headOf` and `pqcKeyStatus` at the parent and submission block hashes with `requireCanonical: true`. Verify the author head transitions and the change in nonce against any author's `RunSubmitted`, `PlanCommitted` and `Attested` events in that block. Count earlier actions only to obtain the nonce used by the signature.
4. Reconstruct the UTF-8 bytes from the [signing formats](../CONTRACT_SPEC.md) and compare their Keccak-256 with the table. Verify the calldata signature against the historical public key with an ML-DSA-87 implementation. A read-only `eth_call` to `pqcVerify` at the submission block hash can repeat the precompile check.

The [reader verifier](../../app/src/lib/publicVerification.ts) marks a check unavailable when it cannot reconcile historical state or event order, or when the historical key reads do not establish the key recorded for the run. The [tests](../../app/src/lib/publicVerification.test.ts) cover earlier and later same-block actions, missing order or archive data, and receipt and signature mismatches.

The check relies on the chain history Diana's RPC returns. The message binds the deployment, author, ShotLog nonce, manifest and result fingerprints, outcome, plan fingerprint and previous author head. The receipt and event establish the run ID and its inclusion in the configured deployment at the observed block and time. Experiment execution, result accuracy and independent reproduction require separate evidence.
