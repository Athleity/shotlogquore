# Bell-state simulator example

ShotLog Bell Simulator 1.0.0 ran `circuit.qasm` with CPython 3.12.10 and the Python standard library. This is an off-chain simulator artifact. The run used 2,048 shots and random seed `20261202`.

```sh
python examples/bell-state/simulate.py --check
```

The check re-executes the circuit, compares the counts and verifies the three SHA-256 digests in [provenance.json](provenance.json). Run the script without options to print the reproduced counts. Use `--record` to save the current execution and runtime metadata.

The simulator starts in `|00⟩`, applies `h` then `cx` to its state vector, and samples the final measurement probabilities. Its two-qubit subset executes indexed `h` and `cx` gates followed by `measure q -> c`. The result bitstrings read from `c[1]` to `c[0]`. [OpenQASM 2.0 language specification](https://arxiv.org/abs/1707.03429)

| Bitstring | Count |
| --- | ---: |
| `00` | 1,042 |
| `01` | 0 |
| `10` | 0 |
| `11` | 1,006 |

[manifest.json](manifest.json) uses the ShotLog v1 schema and binds the canonical fingerprints of [circuit.qasm](circuit.qasm) and [counts.json](counts.json). The simulator source and the execution metadata are available alongside those files.
