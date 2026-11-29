# ShotLog T-00 spike log

## 28 November 2026 IST

Continue with ShotLog (Plan A) as recorded in D-1. The live verifier checks passed. D-11 is pending the wallet test at the Saturday 18:00 IST gate. The current browser policy is QoreX only.

| Day 0 check | Result |
| --- | --- |
| 1. Inspect the scaffold | Ran `create-qorechain-dapp` 0.14.0. Its help listed seven templates. Generated and inspected the `foundry`, `fullstack-web` and `evm-solidity` templates under the ignored spike cache. |
| 2. Recheck official docs | Compared the Rules, FAQ, EVM and wallet references with `API_CONTRACTS.md`. Recorded the differences below. |
| 3. Register a team PQ key and send one hybrid transaction | Pending. The workspace has no team test account address or transaction receipts. Use a funded coin-60 diana account and record the two real hashes. |
| 4. Read the account and window REST endpoints | HTTP 200 for the unregistered zero address and the documented public faucet account. Both had no window. The proven-key and live-window rows need a team account. |
| 5. Deploy the Solidity 0.8.24 probe | Compiled the probe and simulated creation on diana with `cancun`. The returned bytecode exactly matched the local build. The real deployment under an unscoped window is pending. |
| 6. Decode all four key status outputs | `pqcKeyStatus` returned all four values. The faucet account has algorithm `1`, a 2,592-byte key and `possessionProven: false`. The zero address was unregistered. |
| 7. Verify a deterministic signature on diana | The precompile returned `true` for plain and QoreSign-prefixed fixtures and `false` when the message changed. The fixtures use disposable in-memory ML-DSA-87 keys. |
| 8. Verify a QoreX signature | Pending the installed wallet's signing approval and a proven registered key from the team account. Verify the extracted signature against `pqcKeyStatus` using the exact prefixed bytes. |
| 9. Test a scoped QoreX send | Pending a deployed probe and a funded team account. Record the wallet version, matching address, scope and nonce before and after approval, and the receipt. The alternate sender needs its own evidence and the D-11 decision. |
| 10. Measure verification inside the EVM | `eth_call` ran a Solidity constructor that called the real precompile. It verified the fixture and measured 107,491 gas around the `staticcall` at block `10864889`. A deployed probe run with a wallet signature remains pending. |

## Scaffold inspection

The CLI listed `evm-solidity`, `fullstack-web`, `rollup-app`, `foundry`, `hardhat`, `viem-wagmi` and `cosmwasm`. Generated the three candidates with `--network testnet --package-manager npm --yes --no-install`. From `spike/cache/t00`, with the scaffolder cached by running the pinned help command, the commands were:

```powershell
npm.cmd exec --yes --offline --cache .\npm-cache --package=create-qorechain-dapp@0.14.0 -- create-qorechain-dapp review-foundry --template foundry --network testnet --package-manager npm --yes --no-install
npm.cmd exec --yes --offline --cache .\npm-cache --package=create-qorechain-dapp@0.14.0 -- create-qorechain-dapp review-fullstack-web --template fullstack-web --network testnet --package-manager npm --yes --no-install
npm.cmd exec --yes --offline --cache .\npm-cache --package=create-qorechain-dapp@0.14.0 -- create-qorechain-dapp review-evm-solidity --template evm-solidity --network testnet --package-manager npm --yes --no-install
```

The CLI printed `Done! Created review-foundry`, `Done! Created review-fullstack-web` and `Done! Created review-evm-solidity`. The generated files showed that `foundry` includes a Counter contract, Foundry tests and a window helper, `fullstack-web` includes Vite, React, TypeScript and SDK reads, and `evm-solidity` includes Solidity and a viem deploy script. T-01 can use `fullstack-web` for the app and consult the Foundry template for tool configuration. The scaffold review directories are in `spike/cache/t00/`. [Scaffolder reference](https://docs.qorechain.io/developer-tools/scaffolders-and-cli/).

## Documentation differences

- The active Rules page lists a featured image and a video up to three minutes and confirms 2 December at 23:59 UTC. The local fest notes say the image may be generated. Keep the planned image in the submission checklist. The FAQ describes the same-setting two-stage audit and dated reports. [Rules](https://build.qorechain.io/rules), [Builder FAQ](https://build.qorechain.io/faq).
- The four-value precompile ABI matches the contract notes. The current EVM window reference assigns out-of-scope sends to code `27` and invalid opening requests to `28`. The actual refusal strings remain unverified. [PQC precompiles](https://docs.qorechain.io/developer-guide/evm-precompiles/), [EVM authorisation window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).
- The older SDK note about rejecting hedged signatures is outdated. The current guide documents both FIPS 204 forms and deterministic signing as the library default. ShotLog keeps the deterministic rule for reproducibility. [Post-quantum signing](https://docs.qorechain.io/developer-guide/post-quantum-signing/#deterministic-signing-default).
- The wallet guide documents QoreX EVM sending on diana and wallet-managed per-transaction windows. The older integration package describes an earlier wallet release. The message spec documents `pq.signature` and the QoreSign prefix. The installed wallet return shape, accepted data type and resulting window are still unverified. [QoreX dApp guide](https://docs.qorechain.io/qorex/dapp-integration/), [QoreX integrations](https://docs.qorechain.io/developer-tools/qorex-integrations/), [QoreSign message format](https://docs.qorechain.io/qoresign/spec/message-signing-v1/).

## Local build and tests

Used Foundry `1.10.1` and `solc 0.8.24+commit.e11b9ed9.Windows.msvc`. Both downloads matched the publisher's SHA-256 digest. The Windows binaries are in `spike/cache/t00/`. [Foundry release](https://github.com/foundry-rs/foundry/releases/tag/v1.10.1), [Solidity binary index](https://binaries.soliditylang.org/windows-amd64/list.json).

```powershell
$shotlogSpike = Join-Path (Get-Location) 'spike'
$shotlogForge = Join-Path $shotlogSpike 'cache/t00/foundry-v1.10.1/forge.exe'
$shotlogSolc = Join-Path $shotlogSpike 'cache/t00/solc-0.8.24.exe'
& $shotlogForge fmt --root $shotlogSpike --check
& $shotlogForge build --root $shotlogSpike --use $shotlogSolc --offline
& $shotlogForge test --root $shotlogSpike --use $shotlogSolc --offline
node --check spike/check-precompiles.mjs
node --check spike/simulate.mjs
```

The first Foundry test run failed because `src/DianaProbe.sol` did not exist yet. After writing the probe, the compiler reported `Compiler run successful!` and Foundry reported `4 tests passed, 0 failed, 0 skipped`. Formatting and both Node syntax checks exited `0`. Foundry could not write its global signature cache in the sandbox. The build and tests used the workspace cache.

The spike lockfile pins `@qorechain/pqc@0.2.3` for reproducible ML-DSA-87 test signatures, `@qorechain/evm@0.14.0` for public address conversion, and `viem@2.53.1` for ABI encoding and read-only EVM calls. These dependencies are scoped to `spike/`.

## Diana reads

`eth_chainId` returned `0x2648`. The native node information reported `qorechain-diana` with an empty application version field. The EVM parameter response listed `0x0000000000000000000000000000000000000a01` and `0x0000000000000000000000000000000000000a02` as active. `/qorechain/pqc/v1/evm_limits` returned `tx_max_gas: "30000000"` and `precompile_input_max_bytes: "16384"`.

```powershell
npm.cmd --prefix spike run check:precompiles
npm.cmd --prefix spike run check:precompiles -- 0xf1e70c24817e00aee286f7275e14e61cabd20741
```

The first command uses the unregistered zero address. The second uses the faucet address published in the chain developer kit. Both commands exited `0`. [Chain Developer Kit](https://docs.qorechain.io/developer-tools/chain-dev-sdk/).

```json
{"network":"qorechain-diana","chainId":9800,"block":"10864765","account":"0x0000000000000000000000000000000000000000","qorAddress":"qor1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq8ghujl"}
{"pqcKeyStatus":{"registered":false,"algorithmId":0,"pubkeyBytes":0,"possessionProven":false}}
{"accountRest":{"http":200,"cors":null,"body":{"found":false,"account":null}}}
{"network":"qorechain-diana","chainId":9800,"block":"10864769","account":"0xf1e70c24817e00aee286f7275e14e61cabd20741","qorAddress":"qor178nscfyp0cq2ac5x7un4u98xrj4ayp6pt0kw08"}
{"pqcKeyStatus":{"registered":true,"algorithmId":1,"pubkeyBytes":2592,"possessionProven":false}}
{"accountRest":{"http":200,"cors":null,"body":{"found":true,"account":{"address":"qor178nscfyp0cq2ac5x7un4u98xrj4ayp6pt0kw08","public_key":"[3456 characters]","algorithm_id":1,"algorithm_name":"dilithium5","ecdsa_pubkey":"AoCCfTW/vXg0bhMBRGoKgtmMoLCF8ffyC/Jc72jRxj4+","key_type":"hybrid","created_at_height":"8970883","migration_public_key":null,"migration_algorithm_id":0,"classical_key_source":"stored","possession_proven":false}}}}
{"windowRest":{"http":200,"cors":null,"body":{"found":false,"live":false,"opened_height":"0","expiry_height":"0","max_txs":"0","used_txs":"0","max_value":"","used_value":"","remaining_blocks":"0","remaining_txs":"0","remaining_value":"","native_only":false,"allowed_targets":[],"validators":[],"staking_validators":[],"ibc_receivers":[]}}}
{"pqcVerify":"plain","valid":true,"publicKeyBytes":2592,"signatureBytes":4627}
{"pqcVerify":"prefixed","valid":true,"publicKeyBytes":2592,"signatureBytes":4627}
{"pqcVerify":"changed message","valid":false,"publicKeyBytes":2592,"signatureBytes":4627}
{"pqcVerify":"prefixed","directGasEstimate":"313540"}
```

The script shortens the public key's Base64 string by reporting its length. Both accounts returned the same no-window response. Against `Origin: http://localhost:4173`, the account and window REST replies returned no `Access-Control-Allow-Origin` header. The EVM chain-ID response returned `Access-Control-Allow-Origin: *` for that origin. T-02 should still check the actual app origin in a browser.

## Diana simulation

```powershell
npm.cmd --prefix spike run simulate -- $shotlogSolc
```

```json
{"block":"10864889","compiler":"0.8.24+commit.e11b9ed9","evmVersion":"cancun","runtimeBytes":2347,"exactRuntimeMatch":true,"estimatedCreationGas":"559185"}
{"block":"10864889","mode":"eth_call constructor simulation","valid":true,"inputBytes":7492,"measuredGas":"107491"}
```

The `eth_call` constructor ran on the node and the creation gas value is an estimate. The verification number measures around the internal `staticcall`, including call overhead. It is different from the direct transaction gas estimate. Use runtime measurements from the wallet and final deployment before choosing the actual window budget.

## Open work for the gate

The pending steps require the team's funded coin-60 account, PQC registration and hybrid transaction receipts, an unscoped probe deployment and QoreX approvals. Capture only the public `qor1` address, public transaction hashes, signature evidence and window fields. The public faucet sample has no proof of possession and cannot stand in for the team account. The workspace has no Git checkout yet. See [problems.md](problems.md) for the tool setup and remaining blockers.
