# IBM Quantum hardware evidence — Joint-Loss V5

## Execution

- Provider: IBM Quantum
- Backend: `ibm_kingston`
- Execution type: Quantum hardware (`hardware` in the four-choice form)
- Stage: `p3_full`; logical measured register: 19 bits
- Shots: 32,768 per job
- SDK label: Qiskit / qiskit-ibm-runtime SamplerV2; exact package patch versions unavailable
- Qiskit optimization level: 3
- Retained V5 notebook: 12.0 QPU seconds/job; P3 transpilation summary 386 two-qubit gates, depth 836

## Individual IBM jobs and integrity

| Configuration | Round | Job ID | Source key | Unique outcomes | SHA-256 |
|---|---:|---|---|---:|---|
| Plain | 0 | `dc4iqk6q4uuc73a8ugjg` | `phaseA_plain_r0_p3_full` | 5,359 | `bbb1efdee5620fbd0a72c6f5bfafca5c2c45355e85c617d88d64e7e433939048` |
| Plain | 1 | `dc4isduq4uuc73a8uisg` | `phaseA_plain_r1_p3_full` | 5,328 | `5fa9b21598a00bf606ef0fdc7be1dff5d689e39da4c8929829a3935ecbff13ce` |
| DD + twirling | 0 | `dc4iraqnj2vs73dk7ejg` | `phaseA_dd_twirl_r0_p3_full` | 14,977 | `c1f46137d1db6b1b5a88b45c3f767c5f1d0f661b0d62825e1fcb581e158fddc4` |
| DD + twirling | 1 | `dc4it42nj2vs73dk7h00` | `phaseA_dd_twirl_r1_p3_full` | 14,844 | `68b20c5b2da64d21e2805c07bec40aab38e12871294f70cdad5504e021d0ae06` |

All four count files were checked against the archive's `SHA256SUMS.json`; each sums to exactly 32,768 and all keys are 19-bit binary strings. Do not submit pooled files as individual jobs. Pool only rounds within the same configuration.

## Settings

- Plain: dynamical decoupling off; gate twirling off; measurement twirling off.
- DD + twirling: XpXm dynamical decoupling on; gate and measurement twirling on; randomizations/shots per randomization set to auto.

The 386 two-qubit gates/depth 836 are a retained P3 transpilation summary, not exact per-job backend ISA metrics.

## Pooled scientific criteria

| Criterion | Plain (65,536 pooled shots) | DD + twirling (65,536 pooled shots) |
|---|---|---|
| C1 signal | Fail for `p3_full` | Pass |
| C2 event | Fail | Fail |
| C3 rain | Fail | Fail |
| C4 amplification | Pass | Pass |
| C5 QPU budget | Pass | Pass |

These are configuration-level pooled results, not individual round verdicts.

## ShotLog ledger status

- Plain round 0 / Job 1: [Run 4 transaction](https://explore.qore.network/tx/0x4a1e89351fc72d2a999cba21bddc027c3e781d7ea97f7517dcf743ca735dd82f), confirmed. Prepared review fingerprints matched.
- Plain round 1 / Job 2: [Run 5 transaction](https://explore.qore.network/tx/0xce830ff543d75d2aceb9fcbfe6722e2f8643ea09547c9661bfe1aecbf19ee210), confirmed. Result fingerprint matched; manifest fingerprint differs from prepared `0x32b2564f…e11a607` (on-chain value begins `0x736d2f4e`). Unresolved; do not resubmit Job 2.
- DD + twirling round 0 / Job 3: not yet submitted to ShotLog.
- DD + twirling round 1 / Job 4: not yet submitted to ShotLog.

## Provenance limitations

The ShotLog circuit artifact is a logical pre-transpilation gate list extracted from the study payload. It is not the exact transpiled ISA/QASM submitted to IBM. Exact per-job transpiled circuit bytes were not retained. Exact Qiskit/qiskit-ibm-runtime patch versions, per-job start/finish timestamps, physical layout/routing and calibration snapshots were not retained. Do not copy metadata from the unrelated 22 November run. Leave unavailable fields blank or explicitly unavailable.

IBM completion status was visually confirmed from user-supplied IBM Quantum Workloads pages; API-level job-object retrieval was unavailable with the retained credentials. A completed provider job is not proof of scientific acceptance. A ShotLog signature proves that a signer submitted specific fingerprints; it does not independently authenticate IBM provenance, exact executed circuit or scientific correctness.

## Reproduction checklist

1. Verify each individual count file SHA-256 against the table and source archive manifest.
2. Parse JSON and check 19-bit keys and 32,768 total counts.
3. Re-run pooled analysis separately for Plain and DD + twirling.
4. If exact circuit provenance is required, retrieve original IBM job inputs/circuit artifacts from the authorized IBM account. Do not reconstruct a logical circuit and label it executed ISA.
5. For each ShotLog run, compare circuit/result/manifest fingerprints before signing, then preserve transaction, block, run ID and event.
6. Obtain an independent hardware/software rerun and attestation before claiming independent reproducibility.


## Public artifact availability

This repository publishes the evidence summary, job identifiers and individual-file SHA-256 values. The four raw IBM counts JSON files, the four prepared ShotLog manifest JSON files and `p3_full-logical-source.json` are not currently present in this repository; they remain in the prepared research evidence workspace. Do not claim that reviewers can download or independently reproduce the local file checks from GitHub until those original artifacts are added unchanged.
