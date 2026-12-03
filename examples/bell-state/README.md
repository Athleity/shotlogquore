# Bell-state simulator example

This directory contains a local state-vector simulation of a two-qubit Bell circuit. It demonstrates how ShotLog can package a circuit, its result counts, a manifest and file-level provenance.

**This is a software simulation. It was not run on quantum hardware, a cloud quantum provider or QoreChain.**

## Files

| File | Purpose |
|---|---|
| `circuit.qasm` | OpenQASM 2.0 source for the two-qubit Bell circuit. |
| `simulate.py` | Python standard-library simulator and reproducibility check. |
| `counts.json` | Recorded 2,048-shot measurement counts. |
| `manifest.json` | ShotLog v1 manifest with canonical circuit and result fingerprints and execution metadata. |
| `provenance.json` | Simulator version, Python runtime, seed, shot count, measurement bit order and SHA-256 digests of the circuit, counts and simulator source. |

## Circuit

The circuit begins in the computational basis state `|00>`. It applies a Hadamard gate to qubit 0, then a controlled-X gate with qubit 0 as control and qubit 1 as target, and measures both qubits:

    OPENQASM 2.0;
    include "qelib1.inc";
    qreg q[2];
    creg c[2];
    h q[0];
    cx q[0], q[1];
    measure q -> c;

The simulator supports only this example's OpenQASM subset: two-qubit and two-bit declarations, indexed Hadamard gates, indexed controlled-X gates with distinct control and target, and a terminal whole-register measurement. It is not a general OpenQASM interpreter.

The ideal Bell state has equal probability for outcomes 00 and 11 and zero probability for 01 and 10. Finite sampling produces slightly different counts for the two allowed outcomes.

## Recorded execution

| Setting | Value |
|---|---|
| Simulator | ShotLog Bell simulator 1.0.0 |
| Backend label | Local Bell state-vector |
| Runtime | CPython 3.12.10 |
| Shots | 2,048 |
| Random seed | 20261202 |
| Sampling method | Python `random.Random` with inverse-CDF sampling |
| Measurement bit order | `c[1]`, then `c[0]` |

Recorded counts:

| Bitstring | Count | Frequency |
|---|---:|---:|
| `00` | 1,042 | 50.88% |
| `01` | 0 | 0.00% |
| `10` | 0 | 0.00% |
| `11` | 1,006 | 49.12% |
| **Total** | **2,048** | **100.00%** |

The seed makes this software example reproducible in the bundled script. It does not make a physical quantum experiment deterministic and must not be presented as hardware evidence.

## Requirements

- Python 3.12.10 is the runtime recorded for the bundled execution.
- The simulator uses only the Python standard library. No pip packages, SDK, network connection or wallet are required.
- Run commands from the repository root.

## Reproduce the counts

Print the seeded result without changing files:

    python examples/bell-state/simulate.py

On Windows, use the Python launcher if `python` is not on PATH:

    py -3.12 examples/bell-state/simulate.py

## Verify the bundled artifacts

Run:

    python examples/bell-state/simulate.py --check

The script re-executes the circuit with the bundled shot count and seed, compares the output with `counts.json`, and checks the three SHA-256 digests in `provenance.json`:

- `circuit.qasm`
- `counts.json`
- `simulate.py`

A successful check exits with status 0. A mismatch exits with status 1. A compatible Python runtime can reproduce the output; the originally recorded interpreter remains in `provenance.json`.

## Record an execution

The script also supports:

    python examples/bell-state/simulate.py --record

This writes a new `counts.json` and `provenance.json` for the fixed circuit, shot count and seed in the script. **It overwrites the bundled files.** Review the diff before committing changed artifacts. Do not edit the result or provenance by hand.

This command does not update `manifest.json`. If the circuit, result or execution metadata changes, regenerate and review the ShotLog manifest and fingerprints through the normal ShotLog workflow.

## Fingerprints and provenance

The ShotLog manifest uses the app's canonical serialization and Keccak-256 fingerprints for the circuit and result artifacts. The separate `provenance.json` uses SHA-256 digests to identify the exact UTF-8 contents of the circuit, counts and simulator source, with LF line endings.

These records serve different purposes:

- **Manifest fingerprints** are the values ShotLog checks against the on-chain record.
- **Provenance digests** help a reader confirm that the local simulator inputs and source match the files named by the provenance record.

See [manifest.json](manifest.json) and [provenance.json](provenance.json) for the complete records.

## Use the example in ShotLog

1. Open the [ShotLog Record page](https://shotlog-diana.vercel.app/submit).
2. Select [circuit.qasm](circuit.qasm) as the circuit file.
3. Select [counts.json](counts.json) as the measured-counts result file.
4. Enter the backend, shot count, software version and seed shown above.
5. Review the circuit, result and manifest fingerprints before signing.
6. Share the files and manifest with anyone checking the record.

The browser computes fingerprints locally. The blockchain record does not contain the files; a reviewer needs the same files separately.

## Scientific and provenance limits

This example demonstrates a small, reproducible software simulation and artifact workflow. It does not validate a physical device, calibration record, cloud job, quantum SDK or hardware execution. The counts are generated locally from the ideal circuit.

The manifest marks unavailable fields as unavailable instead of inventing provider data. Preserve that distinction when adapting the example to a real experiment: use provider-supplied values where available, identify application-captured and derived values accurately, and leave unknown calibration or timing data unavailable.

For the canonical file format and manifest rules, see [Architecture](../../docs/ARCHITECTURE.md). For plan linkage and manifest projection, see [Plan commitments](../../docs/PLAN_COMMITMENTS.md).
