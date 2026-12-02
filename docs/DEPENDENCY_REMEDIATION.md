# Dependency remediation

The 2 December 2026 review used baseline `fa3f479ebbf568eaaf91cd2b9e49ee540df8625f`. Both npm manifests and lockfiles match those at audit revision `46a508b32277087602033cfa4c101e67da98950f`. The earlier release check recorded seven app package entries. The baseline audit reproduced that count against the public npm registry. [Release checklist](RELEASE_CHECKLIST.md#release-security-gate)

## Runtime dependencies

Both baseline locks pin `viem` `2.53.1`, which resolves `ws` `8.20.1`. The app has one shared `viem` copy for its direct import, `@qorechain/evm` and `@qorechain/sdk`. The spike shares its copy with `@qorechain/evm`. Both kits accept `viem` `^2.0.0`. The app's separate CosmJS path resolves `ws` `7.5.14`.

| Severity | Affected `ws` ranges in this review | First patched releases | Advisory |
| --- | --- | --- | --- |
| High | `>=8.0.0 <8.21.0`, `>=7.0.0 <7.5.11` | `8.21.0`, `7.5.11` | [GHSA-96hv-2xvq-fx4p, CVE-2026-48779](https://github.com/advisories/GHSA-96hv-2xvq-fx4p) |
| High | `>=8.0.0 <8.23.0`, `>=7.0.0 <7.5.14` | `8.23.0`, `7.5.14` | [GHSA-37g9-w4hg-h9qr, CVE-2026-140009](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) |

The two high runtime entries in npm's output represent `ws` and its parent `viem`. npm calculates a parent range of `<=0.0.0-wagmiv2-20230628182101 || 0.2.2 - 2.54.1` and suggests `viem` `2.58.8`. The published `2.58.8` manifest still pins `ws` `8.21.0`, which clears the first advisory and remains in the second advisory's affected range. Both ShotLog manifests use `viem` `2.54.2` and override `viem`'s `ws` dependency to `8.23.0`. The `2.54.2` manifest changes the upstream `ws` pin to `8.21.0` and keeps the other runtime dependency pins and TypeScript peer requirement from `2.53.1`. The targeted override moves the installed `ws` further within major version 8. The two CosmJS `^7` requirements remain on the patched `7.5.14` line. [Viem 2.54.2 release](https://github.com/wevm/viem/releases/tag/viem%402.54.2), [Viem 2.58.8 registry metadata](https://registry.npmjs.org/viem/2.58.8), [ws 8.23.0 release](https://github.com/websockets/ws/releases/tag/8.23.0)

The reported conditions require a WebSocket peer. The browser public client, the Node operator client and both spike scripts use HTTPS for EVM RPC. Browser transactions go through the QoreX provider. The checked-in flows have no `viem` WebSocket transport. The scope of the fix is the installed dependency graph. The clean install resolved the Node `viem` and `isows` paths to `ws` `8.23.0`. In a browser `isows` selects its native WebSocket entry. [Browser client](../app/src/lib/chain.ts), [operator client](../app/scripts/operator.ts), [spike check](../spike/check-precompiles.mjs), [spike simulation](../spike/simulate.mjs)

## Development tooling

The app audit also flagged `tinypool`, `vitest`, `@vitest/mocker`, `vite` and `esbuild`. Both critical entries came from `tinypool` `1.1.1` under `vitest` `3.2.7`. The baseline `@vitest/mocker` was `3.2.7`, `vite` was `5.4.21` and its `esbuild` was `0.21.5`. The separate `tsx` path already used `esbuild` `0.25.12`.

| Baseline package | Affected range relevant to ShotLog | First patched release on the selected or affected line | Advisory |
| --- | --- | --- | --- |
| `tinypool` | `<=2.1.0` | `2.1.1` | [GHSA-5gmw-xhrv-c9v3, CVE-2026-104848](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3) |
| `tinypool` | `<2.1.2` | `2.1.2` | [GHSA-85c8-ppgw-ccpr, CVE-2026-104849](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) |
| `vitest` and `@vitest/mocker` | `>=2.1.0 <4.1.11` | `4.1.11` | [GHSA-82fw-gwwq-j7x9, CVE-2026-84373](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) |
| `@vitest/mocker` | `>=2.1.0-beta.7 <4.1.12` | `4.1.12` | [GHSA-qxg6-89mg-rqv8, CVE-2026-112949](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) |
| `esbuild` | `<=0.24.2` | `0.25.0` | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) |
| `vite` | `<=6.4.1` | `6.4.2` | [GHSA-4w7w-66w2-5vf9, CVE-2026-39365](https://github.com/advisories/GHSA-4w7w-66w2-5vf9) |
| `vite` | `<=6.4.2` | `6.4.3` | [GHSA-v6wh-96g9-6wx3, CVE-2026-53632](https://github.com/advisories/GHSA-v6wh-96g9-6wx3), [GHSA-fx2h-pf6j-xcff, CVE-2026-53571](https://github.com/advisories/GHSA-fx2h-pf6j-xcff) |
| `vite` | `<=6.4.3` | `6.4.4` | [GHSA-587h-7wmj-h5pm, CVE-2026-112942](https://github.com/advisories/GHSA-587h-7wmj-h5pm), [GHSA-698v-4r3x-3vcv, CVE-2026-112943](https://github.com/advisories/GHSA-698v-4r3x-3vcv), [GHSA-r825-w8mm-5pxw, CVE-2026-112944](https://github.com/advisories/GHSA-r825-w8mm-5pxw), [GHSA-9jrq-w75r-8gcw, CVE-2026-112945](https://github.com/advisories/GHSA-9jrq-w75r-8gcw), [GHSA-rq7h-c2jc-7f22, CVE-2026-112946](https://github.com/advisories/GHSA-rq7h-c2jc-7f22) |
| `vite` | `>=4.0.0 <=6.4.5` | `6.4.6` | [GHSA-p4f5-76q4-ffq7](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7) |

The npm baseline reported Vite as high severity. The Vite maintainer's independent critical notice, GHSA-p4f5-76q4-ffq7, also covers `5.4.21` but did not appear in that registry output. The checked-in development command uses Vite's loopback default and CI builds a static bundle. The Vitest command is `vitest run` and neither the browser mode nor UI server is configured. The repository does not pass untrusted worker options to `tinypool`. [App scripts](../app/package.json), [Vite configuration](../app/vite.config.ts), [CI workflow](../.github/workflows/ci.yml)

`vite` `6.4.6` supports the existing `@vitejs/plugin-react` `4.7.0` peer range and resolves the same `esbuild` `0.25.12` already used by `tsx`. `vitest` `4.1.12` supports Vite 6 and Node.js `24.11.1`, the version used by the repo and CI. Its graph removes `tinypool` and resolves `@vitest/mocker` `4.1.12`. This release also fixes GHSA-xp26-3454-mjgp, which would affect the intervening `4.1.11` mocker. The maintainers currently backport security fixes to Vite 6.4 and Vitest 4.1. [Vite release policy](https://vite.dev/releases), [Vitest release policy](https://vitest.dev/releases), [Vite 6 migration guide](https://v6.vite.dev/guide/migration), [Vite 6.4.6 release](https://github.com/vitejs/vite/releases/tag/v6.4.6), [Vitest 4.1.12 release](https://github.com/vitest-dev/vitest/releases/tag/v4.1.12), [GHSA-xp26-3454-mjgp](https://github.com/advisories/GHSA-xp26-3454-mjgp)

## Lockfile and audit evidence

| Lockfile | Baseline SHA-256 | Remediated SHA-256 |
| --- | --- | --- |
| `app/package-lock.json` | `073acf84649781f073b9410b4aecc3be998e71c2c293d5d2b5d9085230d2db03` | `b9712a256004af8b95e8e3b5fb6deed8135e81e6adf9a94c4bd10d3eec4b34df` |
| `spike/package-lock.json` | `5ee69aa7d03e121a376c8ac95eb72ad20ac4c51a4688dc7f291442b168db61be` | `76baf42458344f770d9ebc3395389da06e60648f8612768fea86c5e8c862e641` |

Run `npm audit --json --package-lock-only --ignore-scripts --registry=https://registry.npmjs.org` in each package and add `--omit=dev` for the app runtime graph. Results on 2 December 2026 were as follows.

| Scope | Baseline | Remediated |
| --- | --- | --- |
| App all packages | Exit 1, 2 critical, 3 high, 2 moderate | Exit 0, 0 advisory entries |
| App runtime packages | Exit 1, 2 high | Exit 0, 0 advisory entries |
| Spike all packages | Exit 1, 2 high | Exit 0, 0 advisory entries |

## CI dependency gates

A separate CI job runs for `app` and `spike`, independently of the app and Foundry test jobs. The registry audit includes development dependencies and fails at high or critical severity. The offline check inspects every resolved `ws` copy and fails if any version falls in the ranges covered by the two advisories. The workflow uses read-only repository permissions and disables credential persistence at checkout. [CI workflow](../.github/workflows/ci.yml), [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/), [npm query](https://docs.npmjs.com/cli/v11/commands/npm-query/)

```sh
npm audit --audit-level=high --package-lock-only --ignore-scripts --include=dev --registry=https://registry.npmjs.org
npm query '[name=ws]:semver(<5.2.8 || >=6.0.0 <6.2.7 || >=7.0.0 <7.5.14 || >=8.0.0 <8.23.0)' --package-lock-only --offline --expect-result-count=0
```

Both commands exited 1 against each baseline lock. The query found `ws` `8.20.1` under `node_modules/viem/node_modules/ws` in the app and `node_modules/ws` in the spike. Both commands exited 0 against each remediated lock, the registry reported zero vulnerabilities, and the offline query returned an empty list.

## Local build and tests

These checks used a clean snapshot of `fa3f479` source with the remediated manifests and locks on Node.js `24.11.1` and npm `11.6.2`.

| Check | Result |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund --strict-peer-deps --registry=https://registry.npmjs.org` | Exited 0 in both packages. The app installed 183 packages and the spike installed 24. |
| `npm ls --all viem ws vite vitest @vitejs/plugin-react @vitest/mocker esbuild tinypool` in `app` and `npm ls --all viem ws` in `spike` | Both exited 0. The installed graph resolves `viem` `2.54.2` and its `ws` `8.23.0`. The app's two CosmJS copies resolve `ws` `7.5.14`. |
| `npm test` in `app` | Exited 0. All 124 tests in seven files passed. |
| `npm run build` in `app` | Exited 0. TypeScript passed and Vite `6.4.6` transformed 490 modules and emitted `dist`. |
| `node --check check-precompiles.mjs` and `node --check simulate.mjs` in `spike` | Both exited 0. |

The dependency verification covers the checkout, the local app suite and static build, and the spike's package graph and script syntax. Deployment and live wallet checks require separate evidence.
