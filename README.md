# ShotLog

**Signed, inspectable records for quantum experiments on QoreChain Diana.**

ShotLog records cryptographic fingerprints of experiment files and the settings used to produce them. An author signs a run with a registered ML-DSA-87 key. The ShotLog contract checks that signature on QoreChain Diana and adds the accepted record to the author's on-chain history. Other researchers can inspect the record, check shared files against its fingerprints, and submit an independent attestation.

- **Live Diana testnet app:** [shotlog-diana.vercel.app](https://shotlog-diana.vercel.app/)
- **Source code:** [AyushPaul26/shotlogquore](https://github.com/AyushPaul26/shotlogquore)
- **Contract:** 0x810fcc10de0171ae0c4277c7233375a67258f389
- **Network:** QoreChain Diana testnet, EVM chain ID 9800
- **Deployment:** block 11111003 · [creation transaction](https://explore.qore.network/tx/0x8f845599e7d152608d28152dbf81559aa12f876e67a86f7548cdf14b05fefe9c)


<p align="center">
  <img src="app/public/ibm-quantum-system-one.webp" alt="Illustrative photo of IBM Quantum System One, used on the ShotLog homepage" width="100%" />
</p>

<p align="center">
  <sub>Illustrative IBM Quantum System One photo · <a href="https://commons.wikimedia.org/wiki/File:IBM_Q_system_(Fraunhofer_2).jpg">IBM Research</a> · <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a></sub>
</p>

## What a ShotLog record means

A confirmed record establishes that:

1. The account's registered ML-DSA-87 key signed the fingerprinted submission message.
2. The ShotLog contract accepted the submission on Diana.
3. The record was included in a specific block and linked into that author's submission history.

A fingerprint is a compact integrity check. It lets another person compare a file with the exact bytes represented by the record.

A record **does not** prove that an experiment ran on the claimed hardware, that the submitted results are scientifically correct, or that the author disclosed every run. The files are shared off chain; ShotLog stores fingerprints and structured record data, not the experiment files themselves. Independent reproduction and attestation provide additional evidence, but an attestation is still a signed statement by another account.

## Explore the deployment

| Page | What to do |
|---|---|
| [Dashboard](https://shotlog-diana.vercel.app/dashboard) | Check the Diana connection, recorded runs and plan commitments. |
| [Record](https://shotlog-diana.vercel.app/submit) | Fingerprint the circuit, result file and manifest; review and sign a new run. |
| [History](https://shotlog-diana.vercel.app/history) | Browse submitted runs and filter by author. |
| [Verify](https://shotlog-diana.vercel.app/verify) | Look up a run by ID or transaction hash and check shared evidence. |
| [Compare](https://shotlog-diana.vercel.app/compare) | Compare two result files and inspect the statistical comparison. |
| [Wallet](https://shotlog-diana.vercel.app/wallet) | Check the connected QoreX account, key registration, proof of possession and balance. |
| [About and help](https://shotlog-diana.vercel.app/about) | Read the user-facing explanation and limitations. |

The repository's [Diana evidence log](docs/evidence/README.md) links to the deployment and historical run verification details.

## Execution type choices

The Record form supports four execution types. The selected value is recorded in the ShotLog manifest.

| Form option | Manifest value | When to use it |
|---|---|---|
| **Quantum hardware** | `hardware` | A physical quantum processor, including IBM Quantum `ibm_kingston`. |
| **Quantum simulator** | `simulator` | A local or provider-hosted circuit simulator. |
| **Classical demonstration** | `classical` | A classical algorithm, sampler or demonstration that is neither a quantum-device run nor a quantum simulation. |
| **Other described execution** | `other` | Another execution method. Identify the environment in the Backend name and public description. |

For every IBM Quantum Joint-Loss V5 job in this repository, select **Quantum hardware** (`hardware`). Qiskit is the SDK; it does not make the physical IBM backend a simulator.

## How a run is recorded

1. **Prepare the evidence.** Select a UTF-8 circuit file and a result file. The app supports measured counts, probabilities and error-log evidence, subject to the validation and size limits described in the [architecture](docs/ARCHITECTURE.md).
2. **Describe the execution.** Record the provider, backend, execution type, shots, software and version, and any available compilation, calibration or job details. The manifest records whether each item was supplied by a provider, captured by the application, derived, unavailable or not applicable.
3. **Review the fingerprints.** The browser canonicalizes the files and manifest, displays the resulting fingerprints and shows the manifest that will be shared. The files stay in the browser; the app does not upload them to a ShotLog server.
4. **Sign with QoreX.** The author signs the prepared message using the registered ML-DSA-87 key. The app checks the signature locally before presenting the EVM transaction.
5. **Review and approve the transaction.** The browser submits the exact reviewed, zero-value ShotLog transaction through QoreX's EIP-1193 provider. QoreX handles the wallet approval and, when needed, can request transaction-specific EVM authorization. Check the Diana network, account, ShotLog contract, transaction details and maximum fee in the wallet. Decline an unexpected or broader scope.
6. **Verify the receipt.** After confirmation, the app checks the receipt, the RunSubmitted event and the mined transaction against the reviewed request. The run can then be opened by its ID or transaction hash.

The updated browser transaction path is covered by automated tests. A live approval and receipt test with the installed QoreX wallet is still required; passing CI alone does not establish that the wallet flow works on a user's device. Do not open a manual Any Contract window to work around a failed approval.

## Plans, history and replication

### Plan commitments

An author can commit a fingerprint of the circuit and planned execution settings before submitting a run. A later submission can reference that commitment. The app checks that the commitment belongs to the author and was recorded in an earlier block, and checks the plan projection against the supplied manifest.

The deployed Diana v1 contract has one global commitment slot per plan fingerprint. Identical plans therefore cannot be independently committed by multiple authors under the current v1 design. The proposed v2 change is documented separately in [Plan commitments](docs/PLAN_COMMITMENTS.md); it is not part of the deployed contract.

### Author history

Each accepted run extends that author's hash-linked history. The app checks the previous-head relationship and compares the reconstructed history with the contract's recorded author head. This makes changes to the accepted sequence detectable; it cannot reveal runs that were never submitted.

### Independent attestations

A different account can compare a replica result with the published result and submit a signed agree or disagree attestation. The app provides statistical context for count comparisons, but the attester chooses the verdict. An attestation proves that the account signed that verdict; it does not prove that an independent experiment took place.

## Connect QoreX to Diana

ShotLog writes require a funded EVM account on Diana with a registered ML-DSA-87 key and proof of possession.

- **Browser extension:** install [QoreX](https://docs.qorechain.io/qorex/browser-extension/). In the extension, tap the version number at the bottom of the popup seven times to enable Developer mode, then select **Switch to testnet (diana)**.
- **QoreX phone app:** enable Developer mode and select **Use testnet (developers)** in Settings. Open the public HTTPS ShotLog page in the QoreX in-app browser.
- **Account:** use a funded coin-60 account whose EVM address matches the account used for ML-DSA-87 signing. Confirm registration and proof of possession in the Wallet page.

See the [QoreX dApp integration guide](https://docs.qorechain.io/qorex/dapp-integration/) and the [QoreX browser extension guide](https://docs.qorechain.io/qorex/browser-extension/). Never share a recovery phrase or private key with the application or another person.

QoreX may show more than one approval prompt. Review every prompt separately. The application should request the specific ShotLog transaction; do not approve an unexpected contract, unrestricted target list or different fee.

## Run the project locally

### Prerequisites

The versions used by the repository's CI checks are:

| Tool | Version |
|---|---|
| Node.js | 24.11.1 |
| Foundry | 1.10.1 |
| Solidity compiler | 0.8.24 |
| Python | 3.12.10 for the Bell-state example only |

Install Node.js and Foundry before building. Python is not required to run the web app.

### Install and build

Run these commands from the repository root:

    forge build
    npm --prefix app ci
    npm --prefix app run sync:abi
    npm --prefix app test
    npm --prefix app run build

The ABI synchronization step reads the Foundry artifact produced by forge build and updates the TypeScript ABI file used by the app. Run it after changing the Solidity contract or its ABI. For an ordinary frontend-only change, installing dependencies and building the app is sufficient.

### Start the development server

    npm --prefix app run dev

Vite prints the local address, normally http://localhost:5173. The app is a static React application; chain reads and writes go directly to the configured QoreChain endpoints and the connected QoreX wallet. There is no ShotLog application server or project database.

### Run the test suites

    forge test
    forge test --root spike
    npm --prefix app test

The frontend suite uses Vitest. The Solidity suites use Foundry. The spike suite contains integration probes and fixtures for QoreChain behavior. A passing local test suite does not replace a live wallet test on Diana.

### Build for Vercel

The Vite application lives in the app directory. The Vercel configuration in app/vercel.json supplies the security headers and single-page-app route rewrite. For a deployment configured with app as its project root, use the Vite build output in dist and the build command:

    npm run build

Keep the deployment record in deployments/testnet.json in sync with the contract that the app is intended to read. Do not replace a production deployment until a Preview build has been checked, including wallet connection and transaction approval.

## Example evidence

There are two different example sets in this repository. Do not confuse them:

- **Published Run 1 demo:** [examples/hadamard-run-1](examples/hadamard-run-1/README.md) contains the QASM circuit, counts and manifest used for the integrity-check demonstration. The counts came from a custom Node.js 50/50 sampler, not quantum hardware. The public record is [Run 1](https://shotlog-diana.vercel.app/run/1).
- **Bell-state simulator:** [examples/bell-state](examples/bell-state/README.md) contains a local two-qubit state-vector simulator, a seeded 2,048-shot result, a manifest and file-level provenance. It is a separate, reproducible software simulation—not a hardware execution.

See [Public verification of Diana Runs 1 and 2](docs/evidence/public-run-verification.md) for receipt and signature details.

## Repository guide

| Location | Purpose |
|---|---|
| contracts/ | ShotLog Solidity contract and PQC interface. |
| test/ and spike/ | Foundry contract tests, mocks and QoreChain integration probes. |
| scripts/ | Foundry deployment scripts. |
| app/src/ | React interface, wallet integration, canonicalization, signing and chain reads. |
| app/scripts/ | ABI synchronization, deployment recording and local operator commands. |
| deployments/ | Diana deployment address, block, transaction and compiler settings. |
| examples/hadamard-run-1/ | Published Run 1 integrity-check artifacts and provenance note. |
| examples/bell-state/ | Reproducible local Bell-state simulation and artifacts. |
| docs/evidence/ | Historical chain evidence and verification reports. |
| docs/ | Product, architecture, contract, API, threat-model, audit and release documentation. |

### Further documentation

- [Product requirements](docs/PRD.md)
- [Application specification](docs/APP_SPEC.md)
- [Architecture and file formats](docs/ARCHITECTURE.md)
- [Contract specification](docs/CONTRACT_SPEC.md)
- [Diana API and QoreX integration notes](docs/API_CONTRACTS.md)
- [Plan commitment design](docs/PLAN_COMMITMENTS.md)
- [Threat model](docs/THREAT_MODEL.md)
- [Security review](docs/SECURITY_REVIEW.md)
- [Release checklist](docs/RELEASE_CHECKLIST.md)
- [Master audit and remaining work](docs/MASTER_AUDIT.md)
- [Operator and reviewer handoff](docs/HANDOFF.md)
- [On-chain evidence index](docs/evidence/README.md)

## Credits and license

The frontend structure and TypeScript configuration were adapted from the fullstack-web template in QoreChain's create-qorechain-dapp 0.14.0 scaffold. The project uses QoreChain's SDK, EVM helpers, QoreX provider types and PQC package, alongside React, Vite, TypeScript, viem and Foundry. Package versions are recorded in the app dependency manifests.

ShotLog is distributed under the [MIT License](LICENSE).

## IBM Quantum hardware — Joint-Loss V5

The V5 experiment batch ran on **IBM Quantum `ibm_kingston`**, using the `p3_full` stage, 19 measured bits and 32,768 shots per job. Select **Quantum hardware** (`hardware`) for every one of these jobs in the ShotLog Record form.

| Configuration | Round | IBM job ID | Unique observed bitstrings | Individual counts SHA-256 | ShotLog |
|---|---:|---|---:|---|---|
| Plain — DD/twirling off | 0 | `dc4iqk6q4uuc73a8ugjg` | 5,359 | `bbb1efdee5620fbd0a72c6f5bfafca5c2c45355e85c617d88d64e7e433939048` | [Run 4](https://explore.qore.network/tx/0x4a1e89351fc72d2a999cba21bddc027c3e781d7ea97f7517dcf743ca735dd82f) confirmed |
| Plain — DD/twirling off | 1 | `dc4isduq4uuc73a8uisg` | 5,328 | `5fa9b21598a00bf606ef0fdc7be1dff5d689e39da4c8929829a3935ecbff13ce` | [Run 5](https://explore.qore.network/tx/0xce830ff543d75d2aceb9fcbfe6722e2f8643ea09547c9661bfe1aecbf19ee210) confirmed; manifest mismatch unresolved |
| DD + twirling — XpXm DD, gate/measurement twirling on | 0 | `dc4iraqnj2vs73dk7ejg` | 14,977 | `c1f46137d1db6b1b5a88b45c3f767c5f1d0f661b0d62825e1fcb581e158fddc4` | Not yet submitted to ShotLog |
| DD + twirling — XpXm DD, gate/measurement twirling on | 1 | `dc4it42nj2vs73dk7h00` | 14,844 | `68b20c5b2da64d21e2805c07bec40aab38e12871294f70cdad5504e021d0ae06` | Not yet submitted to ShotLog |

**Common software and compilation metadata:** Qiskit / qiskit-ibm-runtime SamplerV2; optimization level 3. Exact SDK package patch versions were not retained, so the ShotLog software-version field is explicitly marked `not recorded in retained execution artifact`. The retained V5 notebook reports 12.0 QPU seconds per job. Its P3 transpilation summary reports 386 two-qubit gates and depth 836; these are stage-level figures, not per-job ISA metrics.

**Pooled scientific criteria** (two rounds / 65,536 shots per configuration; not individual-job verdicts):

| Criterion | Plain | DD + twirling |
|---|---|---|
| C1 signal | Fail for `p3_full` | Pass |
| C2 event | Fail | Fail |
| C3 rain | Fail | Fail |
| C4 amplification | Pass | Pass |
| C5 QPU budget | Pass | Pass |

**Important evidence limits:** the retained circuit artifact is a logical pre-transpilation gate list, not the exact IBM-transpiled ISA/QASM executed for each job. Exact per-job ISA circuits, SDK patch versions, start/finish timestamps, physical layout/routing and calibration snapshots were not retained. The four individual count files passed the retained checksum and 32,768-count checks, but the raw count JSON files, prepared manifest JSON files and logical circuit source are not yet published in this repository. See the [full IBM V5 evidence report](docs/evidence/ibm-jointloss-v5.md) for detailed configurations, provenance and reproduction notes.

Run 5's result fingerprint matched its prepared counts file, but its on-chain manifest fingerprint differs from the prepared manifest fingerprint. This is disclosed in the evidence report; do not resubmit Job 2 or describe the manifest hashes as matching. A ShotLog fingerprint or signature establishes the bytes submitted by the signer; it does not independently prove IBM hardware provenance or scientific correctness.

## Research evidence

The [Diana evidence index](docs/evidence/README.md) records the deployment and on-chain run history. The [IBM Joint-Loss V5 report](docs/evidence/ibm-jointloss-v5.md) contains the detailed job metadata, file checksums, ledger status, pooled criteria and provenance limitations.
