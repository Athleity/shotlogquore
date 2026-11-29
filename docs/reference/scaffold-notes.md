# T-01 scaffold notes

## Starter used

Generated the official QoreChain `fullstack-web` template with npm in the ignored `spike/cache/t01/shotlog` directory. The command ran from `spike/cache/t01` using the cache from T-00.

```powershell
npm.cmd exec --yes --offline --cache ..\t00\npm-cache --package=create-qorechain-dapp@0.14.0 -- create-qorechain-dapp shotlog --template fullstack-web --network testnet --package-manager npm --yes --no-install
```

Adapted the HTML entry point, React mount, Vite React configuration and strict TypeScript settings for `app/`. The app renders the deployment-pending state. The demo balance and tokenomics code and the REST proxy were omitted. Foundry uses `contracts/` for sources, `test/` for tests and `scripts/` for deployments. Operator-side TypeScript tools will live in `app/scripts/`. [Official scaffolder](https://docs.qorechain.io/developer-tools/scaffolders-and-cli/), [kit versions](https://build.qorechain.io/kits).

## Dependencies and CI

- React and React DOM render the app. Vite and its React plugin generate the static bundle. TypeScript and the React type packages check the source, and Vitest runs the app smoke test. Direct dependencies have exact versions and `app/package-lock.json` records the full dependency tree.
- The workflow pins the GitHub Actions by commit and uses Node.js `24.11.1`, Foundry `1.10.1` and Solidity `0.8.24`. It builds and tests the app and runs both Foundry projects with no testnet credentials.
- The environment template and ignore rules match their pre-scaffold hashes. The existing `ATTESTER_2_KEY` slot is intact.

## Verification on 28 November 2026 IST

The app smoke test first failed because `App.tsx` was missing. It passed after the deployment status screen was added. The Windows sandbox denied Git's clone helper, so the local clone was retried with approval. These commands ran in that clean clone of the scaffold snapshot.

| Command | Result |
| --- | --- |
| `npm --prefix app ci` | `added 105 packages` from the lockfile |
| `npm --prefix app test` | `1 test passed` |
| `npm --prefix app run build` | TypeScript passed and Vite built the static site |
| `forge build` | `Nothing to compile` in the new ShotLog contract directory |
| `forge test` | `Nothing to compile` in the new ShotLog test directory |
| `forge test --root spike` | Compiled with Solidity 0.8.24 and reported `4 tests passed, 0 failed, 0 skipped` |

The clean clone used the cached offline npm packages and the digest-checked Windows Foundry and Solidity binaries from T-00. The CI YAML parsed and contained all six commands. The checkout was only a local test fixture. The project folder still needs its H-1 Git checkout for the ticket commit and a hosted CI run.
