# Threat model

Diana threat model. The [release checklist](RELEASE_CHECKLIST.md) records the source review, remaining acceptance gates, and live evidence.

## What ShotLog protects

The attribution and timing of a run record: this registered post-quantum key signed this fingerprint, and the chain accepted it at this block. Attestations carry the same guarantee.

It does not protect secrecy. Only fingerprints go on chain. It does not prove the experiment really ran on the claimed backend. A dishonest author can sign a fake result with their own key.

## Attacker

Someone who holds an account's classical secp256k1 key, because it leaked or because a quantum computer recovered it from a public key. They do not hold the ML-DSA-87 key.

## What that attacker can and cannot do

| Action | Result | Why |
|---|---|---|
| Send a Cosmos-lane transaction from the account | Refused | The cosmos path requires a Dilithium-5 signature next to the classical one. |
| Open or replace an EVM window | Refused | Opening a window is a Cosmos-lane message that needs the hybrid signature. |
| Send an EVM transaction to ShotLog with no live window | Refused (code 26 or 27) | The EVM lane admits only senders with a registered key and a live window. |
| Send an EVM transaction to ShotLog while a window is live | Requires a valid ShotLog signature for a ledger write | `commitPlan`, `submitRun` and `attest` verify an ML-DSA-87 signature over the current action with the registered key. |
| Move value out of the account through the EVM | Bounded by the active window | A verified ShotLog-only window confines its permitted target and caps the available native value. The browser's enforcement on unavailable scope has an open review finding. |
| Reuse a consumed or stale signature | Rejected | The signed message binds the account nonce, contract address and chain ID. An unconsumed signature remains sensitive while the signed state is current. |

The EVM window is the weak point by design. While it is live, a classical-key holder can spend its slots. The scoped window and small value cap keep that to wasted fees. Close the window when not in use.

## Design choices

- Verify against the key the chain has registered for `msg.sender`, never a key passed in by the caller.
- Require `possessionProven`. Registration without proof is allowed by the chain, so `registered` alone is not enough.
- Domain separation: the signed bytes carry a ShotLog tag, the action, the contract address and the account. QoreX adds its own `qorechain-msg-v1` prefix and the chain id.
- One nonce per account across all three actions. A successful action consumes its signed nonce.
- `keyHash` is stored so a record shows which key signed it, even after a later key rotation.
- No owner, admin, pause or upgrade path. Nobody can edit or delete a record.

## Limits we state openly

- The contract trusts the chain's pqcKeyStatus and pqcVerify precompiles. A bug there is outside this project.
- Block timestamps come from the chain.
- Hardware counts differ by shot noise, so replication is a judgment with a verdict, not a hash match.
- The testnet can be reset without notice, which would erase the records.
- A signature made before a key rotation stays valid as a record of that moment.
- The attack scripts run against testnet with throwaway keys only.

## Background from the research

- The Google Quantum AI paper (arXiv 2603.28846, Babbush et al.) estimates 256-bit elliptic curve discrete log on secp256k1 with 1,200 to 1,450 logical qubits and 70 to 90 million Toffoli gates, under half a million physical superconducting qubits, minutes of runtime once the public key is known. The IonQ paper (arXiv 2609.05625) estimates 19,397 trapped-ion qubits and about 26 days per attempt. These are estimates, not demonstrations.
- The papers separate at-rest attacks (a public key exposed for a long time) from on-spend attacks (a key derived while a transaction waits to be mined). A ShotLog record signed only with a classical key would be forgeable after the first kind of attack. This is why ShotLog requires the ML-DSA-87 signature to be checked on chain.
- NIST IR 8547 (October 2026) deprecates ECDSA, EdDSA and RSA signatures after 2030 and disallows them after 2035, and names ML-DSA (FIPS 204) as the replacement. ML-DSA-87 is security category 5.
- Known gap from pq-permit: the EVM authorisation window protects spending from the account but does not protect signatures that the account makes. Signature domain separation (contract address, chain id, account, nonce, action) must come from our message format. Each field in ShotLog's message exists for that reason.

## Added by the v2 design

- Selective reporting: an author runs five times and submits only the best. The hash chain does not stop this, because unsubmitted runs leave no trace. What it does give is a visible, signed sequence for the runs that were submitted, outcome status so failures can be recorded, and a plan commitment that fixes the circuit and settings before results exist. State this limit in the README. The nonrepudiation paper reaches the same conclusion for software-only systems.
- Stale head fork: an author signs two runs against the same head. The second fails because the nonce and head changed. Test it.
- Plan games: an author commits many plans and cites the one that fits. Plans are public and time-ordered, so this is visible, not prevented.
- Replay across deployments: the contract address and chain id are in the signed message.
- Deterministic signatures only: tests and scripts must not use hedged signing.
- Verdict honesty: an attester can sign agree without running anything. Attestations are claims by registered keys, not proofs. The agreement suggestion reduces honest mistakes, it does not stop dishonest ones.
