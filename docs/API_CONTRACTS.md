# API contracts and chain facts

The official pages were reviewed on 27 and 28 November 2026. The T-00 observations are in the [spike log](reference/spike-log.md). Anything under "Unverified" still needs the indicated test before application code depends on it.

## Network (testnet, qorechain-diana)

| Item | Value |
|---|---|
| Cosmos chain id | qorechain-diana |
| EVM chain id | 9800 |
| Consensus RPC | https://rpc-testnet.qore.host (WebSocket wss://rpc-testnet.qore.host/websocket) |
| REST | https://api-testnet.qore.host |
| EVM JSON-RPC | https://evm-testnet.qore.host (WebSocket wss://evm-ws-testnet.qore.host) |
| Explorer | https://explore.qore.network (switch to Testnet) |
| Faucet | https://dashboard.qorechain.io/faucet, once per 24 hours per account, accepts qor1 addresses only |
| QCAI audit | https://dashboard.qorechain.io/audit |
| Token | QOR, base unit uqor, 1 QOR = 1,000,000 uqor |
| Version | testnet v3.2.9 since 20 November 2026 |
| Minimum gas price | 0.1 uqor per gas |

The qor1 address and the 0x address are the same 20 bytes. Convert with bech32 prefix `qor`.

Public hosts are shared and rate limited. `debug_traceTransaction` is not available. The explorer cannot verify source, so keep source and compiler settings in the repo.

## Accounts and keys

- Use an eth_secp256k1 key (coin type 60). A coin 118 key cannot sign for its EVM address. In QoreX choose "Add an Ethereum account (coin 60)".
- The first transaction of a new account must register its ML-DSA-87 key (`MsgRegisterPQCKeyV2`, classical signature only, with proof of possession). Any other first transaction is refused.
- Registration gas about 600,000, fee about 90,000 uqor (299,233 gas used in the docs test).
- A hybrid transfer uses about 160,000 to 240,000 gas. Opening an EVM window used about 180,000 gas on mainnet.
- ML-DSA-87 sizes: public key 2,592 bytes, signature 4,627 bytes. Algorithm id 1.

## PQC key status (REST)

`GET /qorechain/pqc/v1/account/{address}` accepted `qor1` addresses and returned HTTP 200 for both public samples in T-00. For the unregistered address it returned `found: false` and `account: null`. The registered record returned `found: true` with `account.address`, `account.algorithm_id` (number), `account.public_key` (Base64), and `account.possession_proven` (boolean), among other fields. The registered sample had `possession_proven: false`. Verify the proven case with the team's account. [Observed responses](reference/spike-log.md#diana-reads).

## EVM window (REST)

`GET /qorechain/pqc/v1/evm_window/{address}` returned HTTP 200 with `found: false` and `live: false` when neither public sample had a window. `max_value`, `used_value` and `remaining_value` were empty strings in those responses. `allowed_targets`, `validators`, `staking_validators` and `ibc_receivers` were empty arrays. The other fields and exact strings are in the [observed responses](reference/spike-log.md#diana-reads). Verify the live scoped-window values with the team's account.

Rules:
- An EVM transaction is admitted only if the sender has a registered key and a live window with room.
- Bounds: `blocks` 1 to 17,280, `max-txs` 1 to 1,000, `max-value` above 0 (value plus gas limit times fee cap).
- Each admitted transaction uses a slot and charges its native value plus `gasLimit × feeCap`, converted to uqor and rounded up per transaction. An admitted transaction that reverts still consumes both. Budget the sum across the planned calls, including deliberate reverts. Deployments cost a slot.
- Opening a window replaces the old one and advances the account's EVM nonce. Wait for the open to confirm, refresh the EVM nonce, then sign. A previously signed transaction can be refused with `nonce too low`.
- Scope flags: `--native-only`, and `--allowed-targets 0x..,0x..` (up to 16, refuses contract creation).
- Reads, `eth_call` and gas estimation need no window.
- The window reference lists code `26` for no usable window or registered key, `27` for exhausted or out-of-scope EVM sends, and `28` for invalid opening requests. Confirm the exact JSON-RPC and native error strings in T-02 and T-15. [Window reference](https://docs.qorechain.io/developer-guide/evm-window-reference/).
- The QoreX EIP-1193 dApp integration (extension 0.4.6) opens a per-transaction authorisation window during approval when no existing window covers the requested EVM transaction. The wallet limits the window to the transaction's called contracts where supported and warns if it would admit any contract. A dApp should submit the exact `eth_sendTransaction` request and let QoreX present this approval; it must not require a pre-opened window. [QoreX dApp integration guide](https://docs.qorechain.io/qorex/dapp-integration/).
- Sites cannot request explicit window-open or window-close messages. A user or operator can configure a standing window through QoreX's own screens or operator tooling. A manually opened window defaults to QOR transfers only, so it does not automatically authorise contract calls.

## Other REST reads

- `GET /qorechain/pqc/v1/params`
- `GET /qorechain/pqc/v1/evm_limits` (EVM gas limit per transaction is capped at 30,000,000)
- `GET /cosmos/evm/vm/v1/params`, field `active_static_precompiles`
- `GET /cosmos/tx/v1beta1/txs/{hash}`

## Precompiles

Active on testnet since 27 October 2026. Not active on mainnet.

```solidity
interface IQorePQC {
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external view returns (bool valid);

    function pqcKeyStatus(address account)
        external view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven);
}
```

- pqcVerify at `0x0000000000000000000000000000000000000a01`. Gas is 25,000 plus 8 per byte of ABI input, about 85,000 to 90,000 in practice.
- pqcKeyStatus at `0x0000000000000000000000000000000000000a02`. Gas 2,500. The fourth return value was added in v3.2.4. The @qorechain/evm 0.14.0 type definitions list only three, so do not trust them.
- Write the addresses in lowercase in Solidity.
- A call to an inactive precompile address succeeds and returns empty data. Typed calls that decode will revert, but low-level calls must check the length.
- `registered` alone is not enough. Registration does not require proof of possession, so require `possessionProven` too.
- Never send value to these addresses.
- At block `10864769`, `pqcKeyStatus` returned all four values for the public faucet address, including a 2,592-byte key and `possessionProven: false`. T-00 also verified valid plain and QoreSign-prefixed deterministic signatures using a disposable ML-DSA-87 key. Changed data returned `false`. [T-00 reads](reference/spike-log.md#diana-reads).

## Wallet (QoreX)

- EVM apps: EIP-1193 provider with EIP-6963 discovery.
- Cosmos apps: Keplr-style `signDirect`, post-quantum layer added by the wallet.
- Message signing uses `window.qorex.native`. Check the `signArbitrary` capability. On the documented phone build with no capability list, check for the method. [QoreX dApp integration guide](https://docs.qorechain.io/qorex/dapp-integration/).

```ts
const q = window.qorex.native;
await q.enable("qorechain-diana");
const { bech32Address } = await q.getKey("qorechain-diana");
const sig = await q.signArbitrary("qorechain-diana", bech32Address, data);
```

- QoreX signs `"qorechain-msg-v1|" + chainId + "|" + data`. Data is 1 to 4096 bytes. Data starting with `qorechain-` is refused. The user sees the whole message.
- Verify a message signature against the registered key: `verifyMessageWithChain` from `@qorechain/qoresign/network` with `rest`, `chainId`, `signer`, `data`, `signature`. To check in a contract with pqcVerify, pass the prefixed bytes as the message.
- Extension quirk: after reopening, click Unlock (Enter does not submit) and wait a few seconds.
- Testing on the phone app needs the app switched to testnet and a public HTTPS URL.

## Foundry and deployment

- The project pins Solidity 0.8.24 in `foundry.toml`. Use the diana EVM endpoint with `--rpc-url`.
- Sign replay-protected EVM transactions for chain ID `9800`. The documented refusal for an unprotected transaction is `only replay-protected (EIP-155) Ethereum transactions are accepted`. Record the actual diana response in the spike before treating its exact wording as observed. The ShotLog constructor separately takes the Cosmos chain ID string `"qorechain-diana"`. [Deployment guide](https://docs.qorechain.io/getting-started/deploy-in-5-minutes/).
- `scripts/Deploy.s.sol` checks the public `SHOTLOG_EXPECTED_DEPLOYER` address against the Foundry sender. Select the encrypted keystore with `--account` and supply the matching address with `--sender`. Use the deployment procedure in [HANDOFF.md](../HANDOFF.md).

## Kits we use

| Package | Version | Use |
|---|---|---|
| @qorechain/sdk | 0.14.0 | chain reads, key and window helpers |
| @qorechain/evm | 0.14.0 | EVM helpers (with viem) |
| @qorechain/qorex-types | 0.1.0 | typed QoreX provider |
| @qorechain/pqc | 0.2.3 | optional offline ML-DSA checks |
| @qorechain/qoresign | 0.2.0 | optional message verification |
| create-qorechain-dapp | 0.14.0 | scaffold, credit it in the README |

## Unverified on the installed wallet or deployed app

1. The installed QoreX `signArbitrary` return envelope and how it exposes the 4,627-byte ML-DSA-87 signature. The QoreSign specification documents Base64 `pq.signature` with algorithm ID `1`. Verify the actual QoreX return shape. [Message signing v1](https://docs.qorechain.io/qoresign/spec/message-signing-v1/).
2. Whether `data` can be raw bytes or only a string.
3. Whether QoreX preserves the payload bytes in `qorechain-msg-v1|qorechain-diana|` plus the selected inner data. The precompile verified prefixed and plain fixture bytes in T-00. Repeat with a wallet signature and its registered key before choosing a variant.
4. A real deployment receipt for Solidity 0.8.24. A diana creation simulation using the `cancun` target returned the exact runtime bytecode at block `10864889`. The signed deploy under an unscoped window remains open.
5. Whether SDK 0.14.0 works against testnet v3.2.9.
6. The exact `open-evm-window` fields for the deployer and testnet scripts. Read `qorechaind tx pqc open-evm-window --help` and verify the needed scope and budget fields in T-02. If an operator script uses the SDK to open a window, check its source for the required fields.
7. The registered-and-proven account and live scoped-window responses from a team-owned account. The unregistered, registered-without-proof and no-window public samples are already recorded.

8. Which installed QoreX build can send on diana under a window that allows only the probe contract. T-00 decides the browser fallback from the testnet result. T-02 records it alongside the signing evidence.
9. A full QoreX-to-`pqcVerify` round trip with a registered and proven testnet key. Keep signing deterministic and use the exact bytes matched in the wallet spike.
10. Browser access on the actual app origin. T-00 sent `Origin: http://localhost:4173` and received no `Access-Control-Allow-Origin` header on the two tested REST routes. EVM JSON-RPC returned `*` to the same origin on the chain ID check. [Observed responses](reference/spike-log.md#diana-reads).

## Sources

- docs/reference/RESEARCH.md lists the papers and reference projects.

- https://docs.qorechain.io/developer-guide/evm-precompiles/
- https://docs.qorechain.io/developer-guide/evm-development/
- https://docs.qorechain.io/getting-started/first-transaction
- https://docs.qorechain.io/getting-started/connecting-to-testnet
- https://docs.qorechain.io/architecture/post-quantum-security
- https://docs.qorechain.io/sdk/overview
- https://build.qorechain.io/faq
- https://build.qorechain.io/kits
- https://github.com/qorechain/build-before-qday (workshop 2 vault example)
