# Fest rules and submission checklist

Read from build.qorechain.io (rules, prizes, FAQ, start page) on 27 November 2026. The fest says rules, prizes and dates may still change until the event ends. Check the Rules page again before submitting.

## Dates (UTC)

- Building: 4 November to 2 December 23:59. Only commits from 4 November count.
- Checks: 3 to 5 December. Judging: 6 to 15 December. Winners: 16 December. Payouts: 17 to 22 December.
- There is no submit button. At the deadline the project becomes read only. Finalists may get a change request with 48 hours to answer.
- 2 December 23:59 UTC is 3 December 05:29 IST.

## Category

Post-Quantum dApp, teams of 1 to 3. Prizes: 1st $1,500, 2nd $750, 3rd $500.
Category requirements: scoped EVM window, pqcVerify, two-stage QCAI audit, Foundry or Hardhat tests.

## Scoring (same five criteria for every category)

- Works as described: 25
- QoreChain tech usage, verified in the repo and on chain: 25
- Post-quantum correctness and security: 20
- Originality: 15
- Clarity, UX and documentation: 15

Jurors score by hand and read the audit reports with your explanations.

## Other prizes that apply

| Prize | Condition |
|---|---|
| Best AI-Native Build, $500 | Tick the AI-native option on the project form and keep AI_USAGE.md in the repo. |
| Quantum Campus, $500 | Every team member enrolled as a student during the fest. Proof is requested by email. |
| Regional Award, $200 | Pick the country on the project form. Only for projects that win nothing else. |
| Top-Quality, $250 | Score at least 70 out of 100 and win nothing else. |
| People's Choice, $500, $300, $200 | Community vote with QoreX on mainnet, 6 to 15 December. Team members cannot vote for their own project. |
| Community Grant | Up to $5,000 in QOR for Intermediate projects, paid against milestones from January 2027. |

The Q-Day Drill on 18 November is over.

## Submission requirements

- Public GitHub repo under MIT or Apache-2.0, licence file in the repo, README.
- Video of up to 3 minutes showing the project working (required).
- At least one testnet address (qor1...) the project uses.
- Cover image 16:9, at least 1200 by 675, JPG, PNG or WebP, up to 5 MB (optional, a cover is generated if missing).
- Every member registered individually: GitHub, X, QoreX testnet address.
- Kits and features ticked only if really in the code.
- QoreChain Build GitHub App installed on the repo.
- Libraries, kits and templates credited in the README. Copied projects are disqualified.

## How kits and features are verified

- Kits: the package name appears in a dependency file (package.json, go.mod, Cargo.toml, pyproject and similar).
- Features: proven by transactions from the qor1 addresses on the project page.
- Solidity PQC verify and key status features, and create-qorechain-dapp, are checked by hand by jurors.
- The check runs on save, on every GitHub push, daily, and when you press Check again.
- Commits marked "not counted: no real change" in the live feed do not help.

## Audit files the FAQ asks for

- `docs/audit/` with both reports (PDF), each with its date.
- `docs/AUDIT.md` mapping each stage 1 finding to what was done (fixed with the regression test name, or false positive with a reason).
- One line in the README and in the "How it's made" field of the project page pointing to it.
- Use the same audit setting for both stages: "Ethereum (EVM/Solidity)". Quantum readiness shows "Not scored" there. That is expected.
- Stage 2 is a second run after every stage 1 finding is worked through. Zero findings is not required.

## Ship Weeks badges (My space, checked on testnet)

- First hybrid transaction.
- First contract with a PQC check: deploy a Solidity contract that calls the PQC precompile and paste the deployment transaction. ShotLog earns this.
- First swap in a pool and First QoreSeal key are optional.
