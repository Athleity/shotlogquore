# On-chain evidence

One row per real transaction or reading on qorechain-diana. Add rows as they happen. Include failed attempts that were meant to fail.

| What | Account (qor1) | Tx hash or file | What it shows |
|---|---|---|---|
| PQC key registration | | | First transaction of the account, classical signature only, with proof of possession |
| First hybrid transaction | | | Classical and ML-DSA-87 signatures together |
| Deployment of ShotLog | | [Diana deployment record](../../deployments/testnet.json) | On 2 December 2026, the creation receipt and deployed runtime matched the record and local build. |
| Scoped EVM window opened | | | allowed-targets lists only ShotLog |
| commitPlan | | | Plan committed in an earlier block |
| submitRun referencing the plan | | | Signature verified by pqcVerify, planHash set |
| submitRun with outcome Failed | | | Failed runs are recorded |
| Second submitRun by same author | | | prevHead equals the first run's new head |
| Run submissions 1 and 2 | | [Run 1](https://shotlogquore.vercel.app/run/1), [Run 2](https://shotlogquore.vercel.app/run/2) | A read-only check on 2 December 2026 matched each signed message to the deployed view at the block before submission. Each signature verified locally and through the Diana precompile against the account's registered and proven key. |
| Run 1 demo files | | [Manifest](../../shotlog-hadamard-manifest.json), [circuit](../../shotlog-hadamard.qasm), [counts](../../shotlog-hadamard-counts.json) | The reconstructed manifest and counts matched the on-chain fingerprints. The circuit fingerprint matched the verified manifest. |
| attest | | | Second account |
| Attack: bad signature | | | Reverts with BadSignature |
| Attack: replay | | | Reverts on nonce |
| Attack: no live window | | | Refused on the EVM lane |
| Attack: window open with classical key only | | | Refused |
| Attack: stale head or reused signature | | | Reverts BadSignature |
| Attack: other account uses my signature | | | Reverts BadSignature |
| Attack: author attests own run | | | Reverts AuthorCannotAttest |
| Attack: unlisted target under scoped window | | | Refused, code 28 |
| Real PQC account and window reads | `qor178nscfyp0cq2ac5x7un4u98xrj4ayp6pt0kw08` and the zero address | [T-00 diana reads](../reference/spike-log.md#diana-reads) | Real response shapes for an unregistered account, a registered key without proof of possession, and absent windows. |
| Deterministic ML-DSA-87 precompile checks | | [T-00 diana reads](../reference/spike-log.md#diana-reads) | `pqcKeyStatus` decoded four values. `pqcVerify` accepted plain and prefixed fixtures and refused changed data. |
| Probe bytecode and gas simulation | | [T-00 diana simulation](../reference/spike-log.md#diana-simulation) | Compiled Cancun bytecode executed on diana in `eth_call`. The measured verifier call returned `true`. |

The two recorded signatures establish that the contract accepted the expected bytes and registered keys. A new QoreX UI send under a ShotLog-only window still needs wallet approval and a receipt.

## Readiness on 2 December 2026

| Read-only check | Observed result |
|---|---|
| Diana network and run count | The RPC returned EVM chain ID `9800`. The latest run ID was `2` and both runs had zero attestations. |
| Existing author | The same public author appears on [Run 1](https://shotlogquore.vercel.app/run/1) and [Run 2](https://shotlogquore.vercel.app/run/2). Its key is registered and proven, with algorithm ID `1` and a positive testnet balance. |
| EVM window | The existing author's REST record was readable and reported a closed window. A probe using the hosted app's origin received HTTP 200 with `Access-Control-Allow-Origin: *` for the window route. |
| Prepared demo submission | The verified Run 1 manifest and result fingerprints produced a fresh unsigned `submitRun` message matching the deployed view at ShotLog nonce `2`. The proposed transaction targets the recorded Diana deployment and carries zero native value. The nonce and fee budget must be read again before approval. |
| Desktop wallet | The hosted app returned “Open this page in QoreX or install the QoreX extension.” A wallet session, signing approval, and fresh receipt remain pending. |
| Separate replication account | A separate public address and its independent replication files are pending. |

Follow the [release checklist](../RELEASE_CHECKLIST.md) for the approval sequence and remaining actions.

## Unsigned submission preflight

The 2 December 2026 refresh used public Diana reads only. The same author and recorded deployment were observed. The closed window still listed the ShotLog target. No approval was requested for the expired authorization. The independently checked historical signatures and receipt details are in the [run verification evidence](public-run-verification.md).

| Field | Observed or proposed value |
|---|---|
| Network | `qorechain-diana`, EVM `9800` |
| Public author | `0xf73b99307691b75776334a8c339198e3b1c115d0`, funded, registered ML-DSA-87 algorithm `1`, possession proven |
| Contract | `0x810fcc10de0171ae0c4277c7233375a67258f389` at block `11111003` |
| Function and effect | `submitRun`, one additional completed run using the published demonstration inputs |
| Manifest fingerprint | `0x19735362633b6bcee7f88809137454ca09d3aef0d2b3b06a4c92112bf41a2c83` |
| Result fingerprint | `0x1e4dd5367cf92a598846daeb27f71c5a5146650e45c651c04e7150ecbd91af10` |
| Outcome and plan | Completed (`0`), zero plan fingerprint |
| Nonces at the read | ShotLog `2`, pending EVM `8` |
| Value and budget | 0 QOR native value. The prior window had 0 uqor and 0 slots remaining. The reviewed maximum fee requires a current scoped window and valid transaction estimate. |
| Prior window | ShotLog target only, opened at `11134590`, expired at `11134690` |
| Unsigned signing digest | `0x74d4c56efd4f6e6313935e10f414d1fa1d1810366dde138611f06f46c4771030`. The signing bytes matched the deployed view at the observed nonce. |

Refresh the unsigned data and pending EVM nonce after a new window confirms. Reuse the existing Run 1 demonstration only as a wallet smoke test. The historical files describe a classical custom sampler. The reproduced Bell-state simulator is a separate project example. [Wallet approval checklist](../RELEASE_CHECKLIST.md#wallet-approval-and-receipt-checks), [Bell-state simulator](../../examples/bell-state/README.md).
