# ShotLog Diana release checklist

Status reviewed on 2 December 2026. The remediation pass continued from `fa3f479` on `shotlog-release` and retained the existing Diana deployment. [Master audit](MASTER_AUDIT.md), [Diana deployment](../deployments/testnet.json), [production PRD](PRODUCTION_PRD.md).

| Requirement | Status | Evidence and remaining action |
|---|---|---|
| Fresh QoreX transaction on Diana | **BLOCKED** | [Read-only readiness](evidence/README.md#readiness-on-2-december-2026) and the prepared demo action matched the deployed signing view. QoreX was unavailable in the checked desktop browser, and the funded author's window was closed. Connect the intended QoreX wallet on Diana, verify the ShotLog-only scope, and obtain approval at signing and send. Retain the confirmed receipt. |
| Independent attestation | **BLOCKED** | [Diana evidence](evidence/README.md#readiness-on-2-december-2026) shows no attestations on either recorded run. Use a separate eligible Diana wallet and retain evidence of its independent execution, result fingerprint, verdict, and confirmed `Attested` event. |
| Defensive source security review | **PASS** | The five original findings and dependency alerts have recorded dispositions. [Security review](SECURITY_REVIEW.md). |
| Production PRD and release documentation | **PASS** | [Production requirements](PRODUCTION_PRD.md), [operator handoff](../HANDOFF.md), [threat model](THREAT_MODEL.md), and this checklist. Review the open gates and assign production owners before sign-off. |
| Local tests and production builds | **PASS** | 247 frontend tests, 32 Solidity tests, and 4 spike tests passed. [Integrated verification](MASTER_AUDIT.md#engineering-acceptance-checklist), [PR checks](https://github.com/AyushPaul26/shotlogquore/pull/1/checks). |
| Keep PR #1 open | **PASS** | [PR #1](https://github.com/AyushPaul26/shotlogquore/pull/1) targets `main` from `shotlog-release`. Project lead approval is required before merging. |

## Release security gate

**FAIL.** The deployed Diana contract still uses global plan fingerprints. The browser and CLI now enforce the scoped-window guard in code. Installed QoreX behavior under a real approval remains **BLOCKED**, along with independent security sign-off. [Finding dispositions](SECURITY_REVIEW.md#finding-dispositions), [plan migration proposal](PLAN_COMMITMENTS.md).

The updated locked package graphs returned zero npm advisories. Production field performance and operations are **NOT TESTED**. [Dependency evidence](DEPENDENCY_REMEDIATION.md), [performance audit](PERFORMANCE_AUDIT.md), [production criteria](PRODUCTION_PRD.md#18-definition-of-done).

## Wallet approval and receipt checks

1. Connect QoreX on EVM chain `9800` and match its native address to the intended public EVM account. A registered and proven ML-DSA-87 key with algorithm ID `1` and a funded account are required. Use the [QoreX integration guide](https://docs.qorechain.io/qorex/dapp-integration/) for supported wallet surfaces.
2. Confirm a live EVM window whose only allowed target is the recorded ShotLog contract. Opening a window is a native transaction and needs explicit user approval before signing or sending. The operator opens it through a supported wallet or operator tool that can set the target allowlist. Verify the target, current nonce, and maximum fee before each EVM send. [Diana deployment](../deployments/testnet.json), [window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).
3. For the fresh test, prepare one zero-value `submitRun` using the public Run 1 demo artifacts. Show the selected account, deployment, signing data, current nonce, and scope before asking for QoreX signing approval. Use **Review transaction** after local signature verification. Ask for separate send approval with the transaction's target, zero value, pending nonce and maximum fee visible. [Unsigned preflight](evidence/README.md#unsigned-submission-preflight).
4. Verify the receipt, mined transaction terms and `RunSubmitted` event for the approved fingerprints. Record the wallet version, local signature result, scope, transaction hash and run ID. [Evidence log](evidence/README.md).
5. For independent attestation, obtain the run owner's published artifacts and a separately executed replica result. Check that the replicator's public Diana address differs from the author's, that it has a funded balance and a registered, proven key with algorithm ID `1`, and that the approved window is scoped to ShotLog. The replicator selects a verdict. Obtain approval before each signing or sending step. Verify the `Attested` event and the replica fingerprint, and keep the execution evidence with the receipt.
