# Exploration guide: searching, trial and error

The builder and Astra are free to search, try things on testnet, fail, and change course inside the limits here. The rules in AGENTS.md about keys, testnet only and honest evidence still apply.

## Day 0 (Saturday morning IST): timebox 4 hours

Goal: know what really works before building. Use `spike/` and write everything in `docs/reference/spike-log.md` (what was tried, exact commands, exact output, result).

Checks, in order. Stop and decide at the end of each if one blocks.
1. Run `npx create-qorechain-dapp` and read the scaffold. Note the template names and what each includes.
2. Read the live pages again: build.qorechain.io Rules and FAQ, docs.qorechain.io evm-precompiles and evm-development, the post-quantum-signing page, the QoreX integrations page. Compare with docs/API_CONTRACTS.md and write down every difference.
3. Register a PQ key on a fresh test account (first transaction), send one hybrid transaction.
4. Read `GET /qorechain/pqc/v1/account/{address}` and `evm_window/{address}` and save real responses.
5. Deploy a tiny contract compiled with solc 0.8.24 under an unscoped window. If it fails, try a lower `evm_version`.
6. Call `pqcKeyStatus` with `eth_call` and decode four returns.
7. Get an ML-DSA-87 signature over a known message with `@qorechain/pqc` (deterministic, empty context). Call `pqcVerify` with `eth_call`. This must return true. Try the plain message, then the `qorechain-msg-v1|<chainId>|<data>` form.
8. Try QoreX `signArbitrary` in the extension on diana or the QoreX in-app browser on HTTPS. Capture the public return shape. Find the 4,627-byte signature and verify it with the precompile.
9. Try a scoped EVM send from the installed QoreX. Record the wallet version, account, window scope and outcome. If needed, test a separate EVM wallet as sender for the same account on the probe. Test or document the operator script fallback independently.
10. Measure gas for `pqcVerify` inside a contract call.

At the Saturday 18:00 IST gate, record the project choice and browser sender. Keep QoreX when a scoped send works. If necessary, a separate same-account EVM sender requires team approval and evidence from the probe. Update AGENTS.md and D-11 in docs/DECISIONS.md together. If only the script path works, record it as the evidence path and keep T-08 open. Decide the exact message variant in T-02 from the verified signing bytes. A later project switch needs a written reason and costs a day.

## What Astra and the builder may do

- Search the web and fetch pages (docs.qorechain.io, github.com/qorechain, arXiv, EIPs). Record what was learned and the source in `docs/reference/spike-log.md`.
- Read other fest repos for ideas. Do not copy code.
- Run experiments on testnet with throwaway accounts. Failed transactions are fine, and are good evidence if they were meant to fail.
- Try several approaches for one problem, as long as the final choice and the reason are written down.
- Change the manifest fields, UI layout, names and extra features inside the ticket's goal.
- Propose changes to the contract ABI. Write the proposal in docs/DECISIONS.md first. The ABI is not changed silently, because the contract is deployed once.

## What they must not do

- Put keys or seed phrases anywhere outside `.env`.
- Touch mainnet or an account that ever held mainnet funds.
- State a chain fact as true without a source or a result from testnet. Use "UNVERIFIED" and add a check.
- Fake data in the app or in evidence.
- Copy code from other projects.
- Spend more than the timebox on one problem. At the timebox, write down what is known, then use the fallback ladder.

## Timeboxes and fallback ladder

| Problem | Timebox | If still stuck |
|---|---|---|
| QoreX will not return a usable ML-DSA signature | 2 hours | Sign with `@qorechain/pqc` in a script and keep QoreX for the window and key status |
| EVM transaction cannot be sent from QoreX | 1 hour | Test the same-account EVM wallet option for the T-00 decision. Use the operator script for chain evidence if the browser path remains blocked. |
| pqcVerify returns false for a known good signature | 2 hours | Try message variants, context handling, check key is the registered one, ask in the fest Discord with the exact bytes |
| solc target rejected | 1 hour | Lower `evm_version`, try 0.8.20 |
| REST blocked in browser | 30 minutes | Read through the EVM RPC only |
| SDK 0.14.0 fails on testnet v3.2.9 | 1 hour | Use the CLI or plain REST for that call and say so |
| Faucet empty or limited | n/a | Use accounts funded on Friday, open smaller windows |
| Audit tool errors | 1 hour | Retry with a different setting, save the error screenshots and note it in docs/AUDIT.md |

## Search starters

- GitHub: `qorechain`, `pqcVerify`, `MsgOpenEVMWindow`, `build-before-qday`, `qorex signArbitrary`.
- Docs: docs.qorechain.io developer-guide pages (post-quantum-signing, evm-precompiles, evm-development, exchange-integration, wallet-setup), github.com/qorechain/qoresign, qorex-integrations, qorechain-pqc, qorechain-sdk.
- Standards: FIPS 204 (ML-DSA), NIST IR 8547, OpenSSL 3.5 ML-DSA docs for context string behavior.
- Papers: arXiv 2603.28846, 2609.05625, 2505.15917, 2608.08272, 2605.08586, 2610.09931, 2607.08348, 2606.16965.
- Questions worth answering by search: are there newer SDK or QoreX versions than 0.14.0 and 0.3.x, did the testnet version change after v3.2.9, did the Rules page change, is a project with the same idea in the live feed.

## Keeping a log

Every day append to `docs/reference/spike-log.md`: date, what was tried, result, decision. Every real transaction goes into `docs/evidence/README.md`. This log also feeds AI_USAGE.md, which the Best AI-Native prize reads, so write mistakes honestly.
