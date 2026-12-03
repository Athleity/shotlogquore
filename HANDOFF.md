# ShotLog review handoff

The Diana release points to the existing contract in `deployments/testnet.json`. See the [release checklist](docs/RELEASE_CHECKLIST.md) for current evidence and approval steps, the [test plan](docs/TEST_PLAN.md) for acceptance checks, and the [production PRD](docs/PRODUCTION_PRD.md) for the later launch criteria.

## Focus areas for review

| Area | Start here |
|---|---|
| Contract ABI, plans, runs, attestations and nonce | [ShotLog.sol](contracts/ShotLog.sol), [CONTRACT_SPEC.md](docs/CONTRACT_SPEC.md) |
| Canonicalization, exact message bytes and local verification | [app/src/lib](app/src/lib), [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Testnet wallet behavior and documented remaining questions | [QoreX integration](app/src/lib/qorex.ts), [API_CONTRACTS.md](docs/API_CONTRACTS.md), [T-00 spike](docs/reference/spike-log.md) |
| Run creation, lookup, verification and attestation | [app/src/pages](app/src/pages), [APP_SPEC.md](docs/APP_SPEC.md) |

## Verify the release

Run the build and tests from the project root. The app bundle uses the checked-in deployment record.

```sh
forge build
forge test
forge test --root spike
npm --prefix app ci
npm --prefix app test
npm --prefix app run build
```

## Deploy a new contract when required

1. Choose an encrypted Foundry keystore for the Diana deployer. The account needs at least 1 QOR and a registered ML-DSA-87 key with proof of possession. Set `SHOTLOG_EXPECTED_DEPLOYER` to that account's public `0x` address. Use the same address for `--sender`.
2. Simulate from the project root to obtain the deployment gas estimate. The script requires EVM chain ID `9800` and uses `qorechain-diana` for the constructor.

   ```powershell
   $env:SHOTLOG_EXPECTED_DEPLOYER = '<public Diana deployer address>'
   $shotlogDeployArgs = @('script', 'scripts/Deploy.s.sol:Deploy', '--rpc-url', 'https://evm-testnet.qore.host', '--account', '<Foundry keystore name>', '--sender', $env:SHOTLOG_EXPECTED_DEPLOYER)
   forge @shotlogDeployArgs
   ```

3. Open a fresh unscoped EVM window for contract creation. Budget the gas limit times the fee cap and wait for the opening transaction to confirm. Opening the window advances the EVM nonce. Run Foundry again after confirmation so it obtains the current nonce before signing. [Window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).

   ```powershell
   forge @shotlogDeployArgs --broadcast
   ```

4. Record the new receipt using `npm --prefix app run record:deployment -- <deployment-transaction-hash> --replace`. The recorder checks the creation receipt, exact runtime bytecode and constructor chain ID. Use `npm --prefix app run sync:abi` and `npm --prefix app run build` to rebuild the app with the recorded deployment.
5. For every writer, use a live window whose only target is the new ShotLog address. Budget one slot and the rounded-up native value plus `gasLimit × feeCap` for every admitted transaction, including any that revert. The EVM nonce comes from the account after the window is confirmed. The ShotLog message nonce comes from the contract.

## Operator commands

`prepare` reads the current account state and expected bytes. `verify` checks the signature locally and against the diana precompile, then estimates gas. `send` uses a local diana account with a live ShotLog-only window. It checks the signed bytes, fee budget and pending EVM nonce before broadcasting. Use `AUTHOR_KEY`, `ATTESTER_KEY` or `ATTESTER_2_KEY` as appropriate.

```sh
npm --prefix app run operator -- window <public-address>
npm --prefix app run operator -- prepare <public-address> <action.json>
npm --prefix app run operator -- verify <public-address> <action.json> <signature-file>
npm --prefix app run operator -- send AUTHOR_KEY <action.json> <signature-file>
```

Paths are relative to the repository root. Download an action file from the app review screen. `walletData` is the inner message to pass to the signer. `verifierBytes` is the full prefixed message required by the contract. The signature file accepts the QoreSign message envelope or a hex string with the 4,627-byte ML-DSA-87 signature.

## Testnet checks still open

- **QoreX signing and sending.** Record the installed version. Compare the wallet signature with the deployed `expected*Message` view and the registered key. Confirm the wallet's approval keeps the window scoped to ShotLog and uses the current EVM nonce. Leave D-11 open until a real UI send provides evidence.
- **Browser reads.** The hosted-origin window endpoint returned an allow-origin header on 2 December 2026. T-00 recorded a different result for its tested origin. Confirm availability and scope for the selected account at approval time. Verify the bounded log query ranges and history pagination on Diana. [Current readiness evidence](docs/evidence/README.md#readiness-on-2-december-2026).
- **Independent replication.** The wallet unit tests cover account selection, revoked access and the wrong network. The Solidity suite uses mock precompiles. Demonstrate a real rerun and attestation with a different eligible account. Follow the remaining integration and audit checks in [TEST_PLAN.md](docs/TEST_PLAN.md).

The defensive review records browser and dependency fixes, the immutable plan commitment limitation, and the remaining independent sign-off. Verify the current release head and the outstanding live steps before approval. The fest submission deadline is 3 December 2026 at 05:29 IST. [Master audit](docs/MASTER_AUDIT.md), [security review](docs/SECURITY_REVIEW.md).


## IBM V5 hardware handoff

See [IBM Joint-Loss V5 evidence](docs/evidence/ibm-jointloss-v5.md). The correct backend is IBM Quantum `ibm_kingston`, execution type **Quantum hardware**. All four jobs are 19-bit `p3_full`, 32,768 shots each. Runs 4 and 5 are confirmed on Diana; Job 2's manifest fingerprint mismatch is unresolved. Jobs 3 and 4 remain unsubmitted to ShotLog. The exact backend-transpiled ISA/QASM files and some per-job metadata were not retained; do not invent them. The four-choice UI is on this PR branch. Before release, rerun CI, verify live QoreX approval scope, finish Jobs 3/4 after fingerprint checks, resolve the Run 5 discrepancy, and complete independent attestation/release review. Keep the Vercel project name unchanged; update its Git branch/commit only after CI passes and verify the preview before production promotion.
