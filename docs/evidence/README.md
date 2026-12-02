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
