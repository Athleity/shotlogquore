# Test plan

## Layers

| Layer | Tool | What it proves |
|---|---|---|
| Contract logic | Foundry with mock precompiles | Every branch, revert, nonce rule, event |
| Contract with real signatures | Foundry FFI calling a script that signs with `@qorechain/pqc` | Message bytes and signature layout match what real ML-DSA-87 produces. Skip with a clear note if FFI is unavailable |
| Library | vitest | Canonicalisation, hashing, message building, error mapping |
| Shared vectors | `test/vectors.json` read by vitest and Foundry | TypeScript and Solidity build identical bytes |
| Deployed contract | `app/scripts/` against diana, with deployment scripts in `scripts/` | Real precompiles, real window, real gas |
| App | vitest plus component tests, optionally `@qorechain/qorex-wallet-mock` with Playwright | UI states, error mapping, wallet guard |
| Security | audit stages, attack scripts | See THREAT_MODEL.md |

Postmark (a reference project) uses real signatures through FFI and byte-for-byte checks against the deployed contract. Do the same idea with our own code.

## Foundry unit tests (mocks)

Mocks are placed with `vm.etch` at the two precompile addresses. The status mock returns configurable (registered, alg, pubkey, proven). The verify mock returns true only for a signature equal to a configured value, so a wrong signature fails.

Required tests, with names:
- submit: success stores all fields and emits `RunSubmitted`.
- submit: reverts NotRegistered, WrongAlgorithm(2), PossessionNotProven, BadSignature, EmptyHash (both hashes), PrecompileUnavailable (no code at precompile address).
- submit: nonce increments by exactly one, second use of the same signature reverts BadSignature (message now has a new nonce).
- submit: signature made for another account, another contract address or another action fails.
- attest: success updates counts and emits `Attested`.
- attest: reverts NoSuchRun, AuthorCannotAttest, AlreadyAttested, NotRegistered, BadSignature, EmptyHash.
- attest: agree and disagree counts both work.
- deployment: `chainId()` returns `"qorechain-diana"`. `nextRunId()` starts at `0`, and the first two successful submissions assign run IDs `1` and `2`.
- views: `expectedPlanMessage`, `expectedSubmitMessage` and `expectedAttestMessage` return the full prefixed bytes in the shared vectors.
- plan: commitPlan stores and emits, duplicate reverts PlanExists, run with someone else's plan reverts PlanNotYours, unknown plan reverts PlanNotFound, plan in the same block reverts PlanTooRecent, plan in an earlier block works.
- outcome: Failed and Aborted runs store, resultHash may be zero for them but not for Completed, attest on a non-completed run reverts RunNotCompleted.
- hash chain: head after each run equals the recomputed value, two authors have independent chains, a signature made against an old head fails after another run.
- gas snapshot saved with `forge snapshot`.

Fuzz: random hashes, random run ids (non-existent ones revert), random accounts.
Invariants (handler contract with a bounded set of actors): the four invariants listed in docs/CONTRACT_SPEC.md plus "contract balance is always zero".

## Agreement rule simulation (vitest)

Seeded random generator. 1,000 pairs of 4,000-shot samples from one 3-qubit distribution: at least 990 must come out "consistent" at delta 0.01. Pairs from two distributions with TVD 0.2: none "consistent", most "inconsistent". 20-qubit, 1,000-shot data: always "cannot certify". Chi-square merge rule: cells below expected count 5 are merged, check against a worked example computed by hand and written in the test.

## Shared vectors

`test/vectors.json` holds at least 6 cases: simple circuit with LF, same circuit with CRLF and trailing spaces (must give the same hash), counts with unsorted keys, empty-ish edge cases that must be rejected, a manifest with null seed, an attest message. Each case lists input, canonical text, expected hash and expected message hex.

## vitest

- Canonicalisation: CRLF, trailing spaces, trailing blank lines, empty file rejected, non-UTF-8 handled.
- Counts: sorted keys, whitespace-free output, non-integer rejected, mismatched key lengths rejected, sum versus shots warning.
- Hashes: known keccak256 answers.
- Messages: all three actions, variant chosen in T-02. Pass only the inner payload to QoreX and compare the full prefixed bytes against the contract views.
- Error mapper: every row of the error table, including `nonce too low` and EIP-155 replay protection. Test that an EVM nonce or signing refusal is distinct from a ShotLog `BadSignature` revert.

## On-chain scripts (T-15)

Each script prints the hash and what happened. Expected result in brackets.
1. Register key for each test account [success, classical signature only].
2. Open unscoped window, deploy, open scoped window with ShotLog as the only target [success].
3. submitRun with a valid signature [success].
4. attest from a second account [success].
5. Attack 1: submitRun with a tampered signature [reverts BadSignature].
6. Attack 2: replay the used signature [reverts BadSignature because the nonce changed].
7. Attack 3: send to ShotLog with no live window [refused on the EVM lane, code 26].
8. Attack 4: attempt `MsgOpenEVMWindow` with the classical signature only [refused].
9. Attack 5: a second account submits with the first account's signature [reverts BadSignature].
10. Attack 6: author attests own run [reverts AuthorCannotAttest].
11. Attack 7: send to a non-listed contract address under the scoped window [refused, code 28].

After a window opens or is replaced, refresh the EVM nonce before signing for chain `9800`. Budget a slot and the native value plus `gasLimit × feeCap` for every planned transaction, including deliberate reverts that pass admission. Convert each charge to uqor and round it up before summing. Record both the contract revert and the admission status in evidence where applicable.

## Manual test checklist before the video

- Fresh account with no key shows the right fix.
- Wrong network shows the guard.
- Mismatch between native and EVM account is blocked.
- Change one byte in a file: mismatch.
- Reload the run page by hash: same result.
- Two browsers, two accounts, attest from the second.
- Mobile width layout.
- README steps run on a clean clone by someone who did not write them.

## Coverage and quality gates

`forge coverage` above 90 percent lines on `ShotLog.sol`. `forge fmt --check`. TypeScript `strict`, no `any` without a comment. `npm audit` read, not necessarily zero. CI runs `forge test`, `npm test`, `npm run build`.
