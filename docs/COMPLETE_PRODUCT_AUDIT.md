# ShotLog product audit

The scope is the ShotLog release branch and the existing Diana deployment. The baseline had a working testnet ledger, verified historical submissions and passing CI. The remediation reviewed existing features against their acceptance gates. The audited set adds public verification, measured circuit and result visualization, browser and CLI send guards, and dependency checks while preserving legacy fingerprints and record links. [Master audit](MASTER_AUDIT.md).

## Code and release checks

| Area | Evidence and remaining work |
|---|---|
| Application architecture | A shared run table, canonical artifact parser and send-window assertion are reused across normal entry points. Route chunks isolate the heavier verification and comparison workflows. |
| Data integrity | New metadata keeps the existing manifest version and optional identity fields. Legacy exact-integer spellings preserve their canonical bytes. New execution timestamps require an ISO 8601 zone. Generated files respect verification limits. |
| Wallet safety | Separate user actions prepare the message, approve a signature, review the fee and approve a send. Pending nonce, scope, gas and fee are checked. The receipt is matched to the submitted action and mined envelope. Live wallet confirmation remains blocked. |
| Contract and deployment | The audited deployment and current ABI and Solidity implementation were preserved. The legacy commitment isolation defect is recorded with a separately reviewed revision proposal. |
| Verification and reproducibility | Archive receipt, signature and key evidence, local file verification and simulator artifacts are independently inspectable. A valid signature and matching files support attribution and integrity. They do not establish that a separate investigator reproduced the experiment. |
| Build and CI | Both lockfiles and advisories are checked in CI. The master audit records integrated local results and the PR checks. |
| Design, accessibility and performance | The documented browser workflows, keyboard behavior and viewport checks passed on the local production build. Field performance and assistive-technology acceptance need further tests. |

## Integrated checks

| Command | Observed result |
|---|---|
| `npm --prefix app ci` and `npm --prefix spike ci` | Clean lockfile installs passed. |
| `npm --prefix app test` | 247 tests passed in 12 files. |
| `npm --prefix app run build` | TypeScript and Vite 6.4.6 production build passed. |
| `forge build` | Solidity 0.8.24 compilation passed. |
| `forge test` | 32 passed. |
| `forge test --root spike` | 4 passed. |
| Public npm audits and `ws` resolved-version checks | App full, app runtime and spike graphs had zero advisories. Both version checks returned zero affected versions. |
| `python examples/bell-state/simulate.py --check` | Reproduced 2,048 shots and three artifact SHA-256 values. |

The Windows Foundry commands used the cached compiler and offline mode. The optional Foundry signature-cache warning did not affect the build or test results. The Diana release and independent security acceptance remain open. [Security review](SECURITY_REVIEW.md), [UI and UX audit](UI_UX_AUDIT.md), [accessibility audit](ACCESSIBILITY_AUDIT.md), [performance audit](PERFORMANCE_AUDIT.md).
