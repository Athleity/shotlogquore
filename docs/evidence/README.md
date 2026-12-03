# Diana evidence register

This register distinguishes confirmed on-chain transactions from read-only observations, unsigned preparation and release work that remains open. Add evidence only after checking the transaction or response. Never record a proposed action as a completed transaction.

**Network:** QoreChain Diana testnet  
**Cosmos chain ID:** `qorechain-diana`  
**EVM chain ID:** `9800`  
**ShotLog contract:** `0x810fcc10de0171ae0c4277c7233375a67258f389`  
**Deployment block:** `11111003`

## Confirmed on-chain records

The contract deployment and the first two run submissions were checked against Diana. Full receipt, message and signature reconstruction is in [Public verification of Diana runs 1 and 2](public-run-verification.md).

| Record | Evidence | Verification |
|---|---|---|
| Contract deployment | [Creation transaction](https://explore.qore.network/tx/0x8f845599e7d152608d28152dbf81559aa12f876e67a86f7548cdf14b05fefe9c) | Receipt, deployed address and runtime matched the repository deployment record. |
| Run 1 | [Transaction](https://explore.qore.network/tx/0x48463e1802f0c1f7591570d5a114e1ea599c0c55125856987a6911057b4318e7) · [record](https://shotlog-diana.vercel.app/run/1) | Receipt and `RunSubmitted` event matched the stored run. The reconstructed ML-DSA-87 signature verified locally and through Diana's `pqcVerify` precompile at the submission block. |
| Run 2 | [Transaction](https://explore.qore.network/tx/0x97cb91d946ee9907654d2d56c6a67918d81f5bb9a56856a0ae8655fb766fcf27) · [record](https://shotlog-diana.vercel.app/run/2) | Receipt and `RunSubmitted` event matched the stored run. The reconstructed ML-DSA-87 signature verified locally and through Diana's `pqcVerify` precompile at the submission block. |
| Run 1 demonstration files | [Manifest](../../examples/hadamard-run-1/manifest.json) · [circuit](../../examples/hadamard-run-1/circuit.qasm) · [counts](../../examples/hadamard-run-1/counts.json) | Fingerprints matched the public record. The counts came from a custom Node.js 50/50 sampler, not quantum hardware. |

Both historical submissions carried zero native QOR value and were the only EVM transaction in their respective blocks. The author's ShotLog nonce advanced from 0 to 1 for Run 1 and from 1 to 2 for Run 2. The verification report contains block hashes, message digests, signature digests and the registered key fingerprint.

## Read-only observations

These observations were recorded on 2 December 2026. They did not submit transactions and are not live wallet state.

| Check | Result at the time | Record |
|---|---|---|
| Network | Diana EVM chain ID 9800. | [T-00 reads](../reference/spike-log.md#diana-reads) |
| Contract state | Latest run ID was 2; both runs had zero attestations. | [Run verification](public-run-verification.md) |
| Author key | Registered ML-DSA-87 key, algorithm ID 1, proof of possession. | [Run verification](public-run-verification.md) |
| EVM window | REST record was readable and reported a closed window. | [T-00 reads](../reference/spike-log.md#diana-reads) |
| Hosted-origin REST access | Tested window route returned HTTP 200 and an `Access-Control-Allow-Origin` header. | [T-00 reads](../reference/spike-log.md#diana-reads) |
| PQC precompile | Read-only fixtures decoded key status and tested valid and modified signatures. | [T-00 reads](../reference/spike-log.md#diana-reads) |
| Probe execution | Cancun-targeted probe bytecode ran through `eth_call`; the measured verifier call returned true. | [T-00 simulation](../reference/spike-log.md#diana-simulation) |

Refresh the network, balance, key status and EVM window immediately before any future approval.

## Prepared submission — not broadcast

A read-only preflight on 2 December 2026 reconstructed an unsigned `submitRun` action using the published Run 1 demonstration files. The manifest and result fingerprints matched the intended inputs, and the signing bytes matched the deployed contract's expected message for the ShotLog nonce observed at that time.

**This action was not submitted. It has no transaction hash or receipt.** The wallet did not authorize a send, and the readiness snapshot reported a closed EVM window.

| Field | Value at the time of the read |
|---|---|
| Network | `qorechain-diana`, EVM chain ID `9800` |
| Contract | `0x810fcc10de0171ae0c4277c7233375a67258f389` |
| Action | `submitRun` |
| Outcome | Completed (`0`) |
| Manifest fingerprint | `0x19735362633b6bcee7f88809137454ca09d3aef0d2b3b06a4c92112bf41a2c83` |
| Result fingerprint | `0x1e4dd5367cf92a598846daeb27f71c5a5146650e45c651c04e7150ecbd91af10` |
| Plan fingerprint | Zero hash; no plan attached |
| Native transaction value | 0 QOR |
| ShotLog nonce | 2 |
| Unsigned signing digest | `0x74d4c56efd4f6e6313935e10f414d1fa1d1810366dde138611f06f46c4771030` |

The EVM nonce, fee quote and window budget from that snapshot are not current values. They can change. Refresh transaction terms immediately before wallet approval.

## Open acceptance checks

| Check | Status | Evidence needed |
|---|---|---|
| Fresh browser send with QoreX | **Pending** | Test the updated browser flow on Diana. Record wallet version, account, approval scope, maximum fee, transaction hash, receipt and `RunSubmitted` event. |
| Transaction-specific authorization | **Pending live wallet test** | Confirm QoreX requests the intended temporary scope for the exact ShotLog transaction. Decline unexpected or unrestricted scope. Do not manually enable Any Contract. |
| Independent replication | **Pending** | A different eligible account must independently execute or reproduce the experiment, preserve its result artifact and submit a signed attestation. |
| UI verification of the next run | **Pending** | Open the confirmed run by ID or transaction hash; verify its receipt, signature and shared files. |
| Production acceptance | **Not established here** | Complete the [release checklist](../RELEASE_CHECKLIST.md), live wallet test, independent security review and operational checks. |

Automated tests cover transaction request shape, account changes, fee changes and uncertain-send handling. They do not replace a live QoreX approval and confirmed Diana receipt.

## Reproduce the historical checks

1. Open [Run 1](https://shotlog-diana.vercel.app/run/1) or [Run 2](https://shotlog-diana.vercel.app/run/2), or use the transaction hashes in the verification report.
2. Inspect the receipt, sender, contract destination, `submitRun` arguments and `RunSubmitted` event.
3. Compare the stored run at its submission block with the event and transaction input.
4. Reconstruct the signed UTF-8 message using [CONTRACT_SPEC.md](../CONTRACT_SPEC.md) and compare its Keccak-256 digest with the report.
5. Verify the signature against the historical registered key. Where archive state is available, repeat the read-only `pqcVerify` call at the submission block.

The public verification report records block snapshots, message and signature digests, nonce transitions and author-head transitions. The reader deliberately reports an unavailable result when historical state or event ordering cannot be established.

## Record future evidence

For each new transaction or read, capture enough information for another reviewer to repeat the check.

| Field | Record |
|---|---|
| Date and time (UTC) | |
| Network and EVM chain ID | |
| Account address | |
| QoreX version and platform | |
| Action and contract address | |
| Transaction hash or read endpoint | |
| Block number and block hash | |
| Receipt status and gas used | |
| Wallet approval scope and maximum fee | |
| Event name and decoded arguments | |
| Signature result and key status | |
| Files or command used to reproduce the check | |
| Reviewer and notes | |

Never commit private keys, seed phrases, wallet recovery material or authentication secrets.

## Related records

- [Public verification of Runs 1 and 2](public-run-verification.md)
- [QoreChain spike log](../reference/spike-log.md)
- [QoreChain API and QoreX behavior](../API_CONTRACTS.md)
- [Diana release checklist](../RELEASE_CHECKLIST.md)
- [Threat model](../THREAT_MODEL.md)


## Joint-Loss V5 IBM hardware batch

Four IBM Quantum `ibm_kingston` jobs for `p3_full` are documented in [ibm-jointloss-v5.md](ibm-jointloss-v5.md). Each contains 32,768 19-bit measured outcomes; individual count-file hashes are recorded there. The correct four-choice execution type is **Quantum hardware**. Runs 4 and 5 are on-chain; Job 2 has a manifest fingerprint discrepancy. Jobs 3 and 4 are not yet on-chain. Exact executed ISA/QASM circuits and some per-job metadata were not retained. ShotLog fingerprints prove submitted file bytes, not provider provenance or scientific validity.
