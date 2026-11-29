# Build problems

## T-00 on 28 November 2026 IST

| Check | Result | Resolution or dependency |
| --- | --- | --- |
| `npm.cmd view create-qorechain-dapp@0.14.0 version` and Node requests to the documented diana endpoints | Default shell sandbox returned `ENOTFOUND` for the npm, EVM and REST hosts. | The approved network execution reached all three public services. The scaffold, dependencies and live results were obtained through that path. |
| `Get-Command forge,cast,solc,qorechaind` | None was on PATH. WSL returned `Wsl/E_ACCESSDENIED` and the Docker engine pipe was unavailable. | Used native Foundry and Solidity releases in `spike/cache/t00/` and checked both SHA-256 digests. `qorechaind` is still unavailable. |
| Generated scaffold review | The CLI created all three requested directories and printed their paths. The shell session stayed open after printing the listings. | Read all three generated manifests and closed the idle session. |
| Browser REST availability | No `Access-Control-Allow-Origin` header came back from the account or window routes when tested with the localhost origin. | T-02 should repeat the check in the browser. The EVM key-status read already works at the RPC endpoint. |
| T-00 registration, actual deployment and QoreX send | No funded team account address, public registration receipt or wallet approval was available for those steps. | Use a team-owned coin-60 account on diana and supply public registration and hybrid transaction hashes. Keep D-11 pending until the scoped wallet send is observed. |
| `git status --short --branch` | `fatal: not a git repository (or any of the parent directories): .git` | H-1 supplies a Git checkout. The T-00 changes remain in this folder until then. |
