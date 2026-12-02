# ShotLog

ShotLog is a ledger for signed quantum experiment records on QoreChain diana. Researchers fingerprint their circuit, result and manifest files in the browser. The contract verifies the author's ML-DSA-87 signature against the key registered on chain. It records completed, failed and aborted runs, prior plan commitments, and independent attestations.

A record proves that the registered key signed the fingerprint and the contract accepted it at a specific block and time. Hardware and results are claims by the author. The hash chain tracks submitted runs. Runs never submitted leave no trace.

## Build and open the app

Use Node.js `24.11.1` and Foundry `1.10.1`. Run these commands from the project root.

```sh
forge build
npm --prefix app ci
npm --prefix app run sync:abi
npm --prefix app run build
npm --prefix app run dev
```

Open the local app at `http://localhost:5173`. On Windows PowerShell, use `npm.cmd` if the `npm` script is blocked. The static bundle is in `app/dist/`. Serve `index.html` for app routes such as `/dashboard`, `/run/*` and `/verify/*`. QoreX on a phone requires the hosted HTTPS address. [Hosted ShotLog app](https://shotlogquore.vercel.app/).

Before a diana deployment is recorded, users can still make and download a plan or run manifest. Ledger reads and writes become available after the reviewer records the deployment and rebuilds. [Deployment and review handoff](HANDOFF.md).

## Use ShotLog

1. Connect QoreX on diana with a funded coin-60 account and a registered ML-DSA-87 key with proof of possession. In the extension, tap the version seven times to enable Developer mode. Choose **Switch to testnet (diana)**. In the phone app, choose **Use testnet (developers)** in Settings after enabling Developer mode. [Extension guide](https://docs.qorechain.io/qorex/browser-extension/).
2. Open **Record**, select the circuit and result files, fill in the run settings, and review the fingerprints. **Commit a plan** timestamps the circuit and planned settings for use in a later block.
3. Confirm a live ShotLog-only EVM window before preparing the signing message. Sign in QoreX, then review the estimated fee and pending nonce before approving a separate send. Check the wallet displays the same transaction scope and fee. [QoreX dApp guide](https://docs.qorechain.io/qorex/dapp-integration/), [wallet approval and receipt checks](docs/RELEASE_CHECKLIST.md#wallet-approval-and-receipt-checks).
4. Open **Verify** with a run ID or transaction hash to inspect the receipt and historical signature. Select the shared manifest, circuit and result files to review their fingerprints and any committed plan. Use **Compare** to compare two recorded counts files. A replicator can submit a separate signed verdict under the run. The browser keeps those artifacts local.

## Project references

- [Product requirements](docs/PRD.md)
- [Production requirements](docs/PRODUCTION_PRD.md)
- [Diana release checklist](docs/RELEASE_CHECKLIST.md)
- [Master audit and remaining release work](docs/MASTER_AUDIT.md)
- [Contract ABI and signing format](docs/CONTRACT_SPEC.md)
- [Architecture and canonical file format](docs/ARCHITECTURE.md)
- [Diana evidence](docs/evidence/README.md)
- [Threat model](docs/THREAT_MODEL.md)
- [Security review](docs/SECURITY_REVIEW.md)
- [Reviewer handoff](HANDOFF.md)

## Credits

- The React and Vite entry point and TypeScript configuration were adapted from the `fullstack-web` template in `create-qorechain-dapp@0.14.0`. [QoreChain scaffolder](https://docs.qorechain.io/developer-tools/scaffolders-and-cli/).
- ShotLog uses `@qorechain/evm` for address conversion, `@qorechain/pqc` for local ML-DSA-87 verification, `@qorechain/qorex-types` for wallet discovery and capabilities, and `@qorechain/sdk` for operator window reads. [QoreChain kits](https://build.qorechain.io/kits).
- viem provides typed ABI encoding and EVM calls. React, Vite and TypeScript build the static app. tsx runs the TypeScript operator commands.

## Sample demo files

The file set for [Diana Run 1](https://shotlogquore.vercel.app/run/1) includes the
[circuit](shotlog-hadamard.qasm), [counts](shotlog-hadamard-counts.json), and
[manifest](shotlog-hadamard-manifest.json). The Run 1 record preloads the
published files in **Verify files** and checks their fingerprints. To check
your own copies, select the manifest first, then the circuit and counts.

The QASM file describes a one-qubit Hadamard circuit, but it was
not executed by a quantum simulator or quantum hardware.

The counts file contains 1,000 samples (497 zeros and 503 ones)
generated using a custom Node.js random 50/50 sampling script.
These counts are not experimental or quantum-simulation results.

The manifest was reconstructed from the demo files and public metadata. Its
canonical fingerprint matches Run 1. The fingerprints verify the integrity of
the demo files.

The Bell-state example is a separate local state-vector simulation with 2,048 measured shots, a seeded replay command and executable provenance. [Bell-state artifacts and reproduction](examples/bell-state/README.md).
