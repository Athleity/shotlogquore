# ShotLog review handoff

The coding deliverable includes the Solidity contract, the React app, and diana build and operator scripts. This pass runs compiler and production build checks. Contract tests, wallet approval and testnet deployment are for the reviewer. Follow [TEST_PLAN.md](docs/TEST_PLAN.md) for acceptance criteria and save observed receipts in [docs/evidence](docs/evidence/README.md).

## Focus areas for review

| Area | Start here |
|---|---|
| Contract ABI, plans, runs, attestations and nonce | [ShotLog.sol](contracts/ShotLog.sol), [CONTRACT_SPEC.md](docs/CONTRACT_SPEC.md) |
| Canonicalization, exact message bytes and local verification | [app/src/lib](app/src/lib), [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Testnet wallet behavior and documented remaining questions | [QoreX integration](app/src/lib/qorex.ts), [API_CONTRACTS.md](docs/API_CONTRACTS.md), [T-00 spike](docs/reference/spike-log.md) |
| Run creation, lookup, verification and attestation | [app/src/pages](app/src/pages), [APP_SPEC.md](docs/APP_SPEC.md) |

## Deploy and configure

1. Use the diana public endpoints in `.env.example`. The deployer needs a funded coin-60 account, a registered ML-DSA-87 key with proof of possession, and a local `DEPLOYER_KEY`. Keep account secrets in the operator's ignored `.env`.
2. Open a fresh unscoped EVM window from the native CLI for deployment or redeployment. Size the window for the deployment gas limit times its maximum fee per gas and wait for the opening transaction to confirm. Opening it advances the EVM nonce. [Window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).
3. Run the following commands at the project root. Foundry obtains the current EVM nonce from diana after the window opens. The script uses the Cosmos ID `qorechain-diana` for the constructor and requires EVM chain ID `9800`.

   ```sh
   forge build
   forge script scripts/Deploy.s.sol:Deploy --rpc-url https://evm-testnet.qore.host --broadcast
   npm --prefix app ci
   npm --prefix app run sync:abi
   npm --prefix app run record:deployment -- <deployment-transaction-hash>
   npm --prefix app run build
   ```

4. The recorder verifies the successful creation receipt, exact runtime bytecode and constructor chain ID before writing `deployments/testnet.json`. On redeployment, pass `--replace` to the recorder and rebuild the static app.
5. For each writer, use a live window whose only target is the new ShotLog address. Budget one slot and the rounded-up native value plus `gasLimit × feeCap` for every admitted transaction, including any that revert. Set the EVM nonce after the window is confirmed. The ShotLog message nonce comes from the contract.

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
- **Browser reads.** Verify REST CORS on the hosted origin. T-00 saw no allow-origin header on the window route and usable EVM RPC CORS. In that case the window row reports unavailable and the CLI can read it. Verify the bounded log query ranges and history pagination on diana. [T-00 observations](docs/reference/spike-log.md#diana-reads).
- **Core flows.** Commit a plan and submit a later run referring to it. Record completed, failed and aborted runs. Look up the completed run by ID and transaction hash. Confirm the file checks, statistics and counts using two different replicator accounts. Check contract invariants and rejection cases from the test plan.

Add the new contract and frontend test coverage described in [TEST_PLAN.md](docs/TEST_PLAN.md). The workspace contains the scaffold smoke test and the T-00 probe tests. Audit reports, public hosting and fest submission artifacts follow after review. The submission deadline is 3 December 2026 at 05:29 IST.
