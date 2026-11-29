# Glossary

- **QoreChain**: Cosmos SDK L1 with EVM, CosmWasm and SVM lanes. Testnet is `qorechain-diana`.
- **diana**: the testnet. Chain id `qorechain-diana`, EVM chain id 9800.
- **QOR / uqor**: token and base unit. 1 QOR = 1,000,000 uqor.
- **qor1... address**: the bech32 form of an account. The same account has a 0x form on the EVM lane (coin type 60).
- **ML-DSA-87**: post-quantum signature scheme from FIPS 204, security category 5. Public key 2,592 bytes, signature 4,627 bytes.
- **Hybrid signature**: classical secp256k1 plus ML-DSA-87 together. Required on the Cosmos path.
- **MsgRegisterPQCKeyV2**: first transaction of a fresh account. Registers the ML-DSA-87 key with a proof of possession. Classical signature only.
- **Proof of possession**: the key signs `qorechain-pqc-pop-v1|<chain-id>|<algorithm id>|<address>|<public key hex>`. Registration does not force it, so contracts must check `possessionProven`.
- **pqcVerify**: precompile at `0x...0a01`. Checks an ML-DSA-87 signature over message bytes.
- **pqcKeyStatus**: precompile at `0x...0a02`. Returns registered, algorithmId, pubkey, possessionProven for an address.
- **EVM authorisation window**: a native-lane message (`MsgOpenEVMWindow`) that must be open before an account's EVM transactions are accepted. Limits blocks (1 to 17,280), transactions (1 to 1,000) and native value. Can be scoped to allowed targets (16 max) or native only.
- **QoreX**: the QoreChain wallet. Exposes `window.qorex` and an EIP-6963 provider.
- **QCAI audit**: the fest's AI audit tool at dashboard.qorechain.io/audit. Two stages are required for this category.
- **Fingerprint**: keccak256 hash of canonicalised content.
- **Manifest**: small JSON describing a run. Its hash is `manifestHash`.
- **Attestation**: a second account's signed statement that a replica agrees or disagrees.
- **Ship Weeks badges**: checks on My space, including "First contract with a PQC check".
