# ShotLog Diana release checklist

Status recorded on 2 December 2026. The source review and local tests covered `46a508b32277087602033cfa4c101e67da98950f` on `shotlog-release`. The release uses the existing [Diana deployment](../deployments/testnet.json). The [production PRD](PRODUCTION_PRD.md) defines the later launch requirements.

| Requirement | Status | Evidence and remaining action |
|---|---|---|
| Fresh QoreX transaction on Diana | **BLOCKED** | [Read-only readiness](evidence/README.md#readiness-on-2-december-2026) and the prepared demo action matched the deployed signing view. QoreX was unavailable in the checked desktop browser, and the funded author's window was closed. Connect the intended QoreX wallet on Diana, verify the ShotLog-only scope, and obtain approval at signing and send. Retain the confirmed receipt. |
| Independent attestation | **BLOCKED** | [Diana evidence](evidence/README.md#readiness-on-2-december-2026) shows no attestations on either recorded run. Use a separate eligible Diana wallet and retain evidence of its independent execution, result fingerprint, verdict, and confirmed `Attested` event. |
| Defensive source security review | **PASS** | The Codex Security scan reviewed the contract, browser, CLI, and release controls at the recorded revision. It confirmed four medium and one low source findings. [Release security gate](#release-security-gate). |
| Production PRD and release documentation | **PASS** | [Production requirements](PRODUCTION_PRD.md), [operator handoff](../HANDOFF.md), [threat model](THREAT_MODEL.md), and this checklist. Review the open gates and assign production owners before sign-off. |
| Local tests, production build and GitHub CI | **PASS** | `npm --prefix app test` reported 124 passing tests. `forge test` reported 30 passing tests. `forge test --root spike` reported 4 passing tests. Both builds passed. [CI for the reviewed revision](https://github.com/AyushPaul26/shotlogquore/actions/runs/46851104152), [latest PR checks](https://github.com/AyushPaul26/shotlogquore/pull/1/checks). |
| Keep PR #1 open | **PASS** | [PR #1](https://github.com/AyushPaul26/shotlogquore/pull/1) targets `main` from `shotlog-release`. Project lead approval is required before merging. |

## Release security gate

**FAIL.** Scope enforcement, plan verification, artifact validation, and dependency advisories need remediation and review before production acceptance. The source review established the five findings below on the reviewed revision. The installed wallet behavior under a pending or changing approval remains to be tested.

| Severity | Area | Required action |
|---|---|---|
| Medium | Browser EVM window scope | Require confirmed ShotLog-only scope and fee budget at dispatch, including on read failure. Confirm the wallet maintains the approved Diana account and network through the transaction. |
| Medium | Plan identifiers shared across authors | Document the first-writer limitation on the current contract. Enforce author-scoped commitments in a reviewed contract revision before advertising independent preregistration of identical plans. |
| Medium | Plan settings in the run view | Verify the manifest's canonical plan fields against the prior commitment. Show match, mismatch or unavailable. Describe block timing relative to submission. |
| Medium | JSON artifact verification | Reject duplicate decoded member names and lossy numeric tokens before canonicalization. Verify the accepted format across supported tools. |
| Low | Large shared artifacts | Bound file size before reading, cap pasted manifests and keep verification responsive. |

The npm advisory check returned seven flagged package entries in the full app graph, including two critical development-tooling entries. The runtime-only graph reported two high entries, `viem` and its `ws` dependency path, with a `viem` upgrade identified by npm. These are package notices. Review the affected runtime and tooling paths, upgrade to supported patched versions, and rerun the builds, tests and advisory check. [ws availability advisory](https://github.com/advisories/GHSA-96hv-2xvq-fx4p).

Independent security sign-off, performance targets, and production operations are **NOT TESTED** in this release checklist. Evidence required for those gates is in the [production PRD](PRODUCTION_PRD.md).

## Wallet approval and receipt checks

1. Connect QoreX on EVM chain `9800` and match its native address to the intended public EVM account. A registered and proven ML-DSA-87 key with algorithm ID `1` and a funded account are required. Use the [QoreX integration guide](https://docs.qorechain.io/qorex/dapp-integration/) for supported wallet surfaces.
2. Confirm a live EVM window whose only allowed target is the recorded ShotLog contract. Opening a window is a native transaction and needs explicit user approval before signing or sending. The operator opens it through a supported wallet or operator tool that can set the target allowlist. Verify the target, current nonce, and maximum fee before each EVM send. [Diana deployment](../deployments/testnet.json), [window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).
3. For the fresh test, prepare one zero-value `submitRun` using the public [Run 1 demo artifacts](../README.md#sample-demo-files). Treat the resulting record as a smoke test using the same published inputs. Show the selected account, deployment, signing data and current nonce before requesting explicit approval for the QoreX signature. Request approval again before the EVM transaction is signed or sent, with the target, zero value and wallet fee cap visible.
4. Verify the confirmed receipt and the `RunSubmitted` event for the approved fingerprints. Record the wallet version, successful local signature verification, approval scope, transaction hash and run ID in the [evidence log](evidence/README.md).
5. For independent attestation, obtain the run owner's published artifacts and a separately executed replica result. Check that the replicator's public Diana address differs from the author's, that it has a funded balance and a registered, proven key with algorithm ID `1`, and that the approved window is scoped to ShotLog. The replicator selects a verdict. Obtain approval before each signing or sending step. Verify the `Attested` event and the replica fingerprint, and keep the execution evidence with the receipt.
