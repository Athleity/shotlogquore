# Idea shortlist and how to choose

Plan A is fully specified in this pack (PRD, CONTRACT_SPEC, APP_SPEC, TEST_PLAN). Plans B to E are shorter outlines. The builder may switch after the Day 0 checks in docs/EXPLORATION.md, as long as the shared parts still apply: the signing path, the window, the audit steps and the submission pack work for any of them.

## Landscape (from the 198 projects listed on 27 November 2026, rough count by eye)

Crowded: vaults, escrows, inheritance and savings circles (25+), AI agents with spending limits (25+), Quantum Pass readiness checkers (25+), sealed bids and encrypted messaging (20+), rollups and oracles (about 15), generic notaries and attestations (about 8: QoreStamp, QoreWitness, The Record, Hallmark, Qommit, Tree Rings, Qampus, Rivet).
Not found in the list: anything about quantum experiments or research results, randomness beacons built on quantum sources, forecast tracking, or calibration records. Absence in a list is not proof nobody else is building it. Check the live feed again before committing.

## Scoring rubric used below

1 to 5 each. Originality against the 198, Feasibility in 5 days by novices with Astra, PQ depth (how much of the judging item "post-quantum correctness" it can show), Team fit (quantum background), Demo (clear in 3 minutes), Risk (5 means low risk).

## Plan A: ShotLog, ledger of quantum experiment results (default)

Theory: a result record is only useful years later if its author and time can be proven, and ECDSA signatures may not survive that long (Google Quantum AI, arXiv 2603.28846; IonQ, arXiv 2609.05625; NIST IR 8547). Existing tools (QBOM) record but do not sign or anchor. Reproducibility studies (arXiv 2607.08348) show most quantum papers cannot be rerun. ShotLog signs fingerprints with ML-DSA-87, verifies on chain, chains an author's runs, records failures, optionally commits plans first, and lets others attest with a stated agreement rule.
Scores: Originality 5, Feasibility 4, PQ depth 4, Team fit 5, Demo 4, Risk 4. Total 26.
Full specification: docs/PRD.md and the files it links.

## Plan B: Entropy Ledger, signed randomness from named sources

Theory: randomness beacons (drand style) are trusted for lotteries, audits and sampling. A beacon whose signatures can be forged after Q-Day lets someone rewrite history. Design: registered sources (a QRNG device, a script, a lab) publish a commitment to a random block each epoch, signed with ML-DSA-87. The contract verifies and stores it. Consumers combine several sources by hashing their outputs together in a fixed order, so one honest source is enough for unbiased output, provided sources commit before anyone reveals (commit then reveal in two epochs).
What it can prove: who published which bytes at which block, and that the combined output depends on every source. What it cannot prove: that a source's bytes are truly quantum random, since no statistical test proves that. Say so (NIST SP 800-90B covers entropy assessment off chain). The team's optics background helps with the explanation, but the chain proves nothing about physics.
Scores: Originality 4, Feasibility 4, PQ depth 4, Team fit 4, Demo 4, Risk 3 (raffle and lottery projects exist, last-revealer bias needs careful handling). Total 23.
Sketch: `registerSource` (needs key status), `commit(epoch, hash, sig)`, `reveal(epoch, bytes, sig)`, `beacon(epoch)` returns hash of all revealed values, penalty-free but missing reveals are recorded and shown. Fully on chain, no off-chain service except a script that publishes.

## Plan C: Q-Day Forecast Ledger, scored predictions

Theory: claims about when quantum computers will break cryptography are made constantly and rarely scored. A forecast committed in advance with a proper scoring rule (Brier score for yes or no events) makes calibration measurable. Design: authors commit hashed forecasts with a probability and a resolution date, signed with ML-DSA-87. After the date, a set of resolvers (registered keys) attest the outcome. The app computes Brier score per author from events. The sealed prediction part is visible only after reveal.
Limits: resolution trust. Mitigate with at least two resolver attestations and an "unresolved" state. QPredict already does sealed predictions in general, so focus on the scoring and the quantum-milestone framing.
Scores: Originality 3, Feasibility 4, PQ depth 3, Team fit 4, Demo 4, Risk 3. Total 21.

## Plan D: Calibration Anchor, signed device calibration snapshots

Theory: the provenance paper (arXiv 2608.08272) finds calibration is often only "current at retrieval", not linked to the execution, so later nobody can say what the device looked like during a run. Design: anyone with a registered key can anchor a hash of a calibration snapshot with the backend name and an observation time, signed. A run in Plan A can point to a snapshot hash. Standalone, it is a time-stamped device-drift record.
Scores: Originality 4, Feasibility 5, PQ depth 3, Team fit 5, Demo 2 (hard to show in 3 minutes), Risk 4. Total 23. Best as a module inside Plan A, not a project.

## Plan E: Algorithm Sunset Registry

Theory: NIST IR 8547 sets 2030 (deprecate) and 2035 (disallow) for ECDSA, EdDSA and RSA. Teams need a machine-readable place that says which algorithms an application accepts and until when. Design: maintainers register an app's accepted algorithms with sunset dates, signed with ML-DSA-87. Others read it and the registry emits warnings.
Risk: close to the 25+ readiness checkers. Low novelty.
Scores: Originality 2, Feasibility 5, PQ depth 3, Team fit 3, Demo 3, Risk 4. Total 20.

## Recommendation and tie breaks

Default Plan A. Switch only if the Day 0 checks show the signing path cannot work for a record-and-verify design (then all plans suffer, so fix the path first) or a rival with the same idea appears in the live feed. If A is blocked for reasons specific to A, take B. Keep D as a module of A (an optional `calibration.reference` already exists in the manifest) and mention C and E as future work in the README.

## Combining ideas

Allowed and encouraged if time allows: A with D (calibration anchors) or A with the Plan C scoring idea applied to replication verdicts. Do not start a second project before A's P0 is green.
