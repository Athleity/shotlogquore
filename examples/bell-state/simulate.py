"""Execute the bundled two-qubit OpenQASM circuit and sample its measurements."""

import argparse
import hashlib
import json
import math
import platform
import random
import re
from bisect import bisect_right
from itertools import accumulate
from pathlib import Path


HERE = Path(__file__).resolve().parent
VERSION = "1.0.0"
SHOTS = 2048
SEED = 20261202


def simulate(source, shots, seed):
    code = re.sub(r"//[^\r\n]*", "", source)
    statements = [" ".join(statement.split()) for statement in code.split(";")]
    declarations = ['OPENQASM 2.0', 'include "qelib1.inc"', 'qreg q[2]', 'creg c[2]']
    if statements[:4] != declarations or statements[-2:] != ["measure q -> c", ""]:
        raise ValueError("Use q[2] and c[2] with a terminal whole-register measurement.")

    state = [1 + 0j, 0j, 0j, 0j]
    for statement in statements[4:-2]:
        hadamard = re.fullmatch(r"h q\[([01])\]", statement)
        controlled_x = re.fullmatch(r"cx q\[([01])\],\s*q\[([01])\]", statement)
        if hadamard:
            mask = 1 << int(hadamard[1])
            for basis in range(len(state)):
                if basis & mask == 0:
                    other = basis | mask
                    a, b = state[basis], state[other]
                    state[basis] = (a + b) / math.sqrt(2)
                    state[other] = (a - b) / math.sqrt(2)
        elif controlled_x and controlled_x[1] != controlled_x[2]:
            control = 1 << int(controlled_x[1])
            target = 1 << int(controlled_x[2])
            for basis in range(len(state)):
                if basis & control and basis & target == 0:
                    other = basis | target
                    state[basis], state[other] = state[other], state[basis]
        else:
            raise ValueError(f"Unsupported instruction: {statement}")

    cumulative = list(accumulate(abs(amplitude) ** 2 for amplitude in state))
    outcomes = [f"{basis:02b}" for basis in range(len(state))]
    counts = dict.fromkeys(outcomes, 0)
    sampler = random.Random(seed)
    for _ in range(shots):
        sampled = bisect_right(cumulative, sampler.random() * cumulative[-1])
        counts[outcomes[sampled]] += 1
    return counts


def json_text(value):
    return json.dumps(value, indent=2, sort_keys=True) + "\n"


def file_digest(path, content):
    return {"path": path, "sha256": hashlib.sha256(content.encode("utf-8")).hexdigest()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--record", action="store_true", help="Write the counts and provenance files.")
    mode.add_argument("--check", action="store_true", help="Verify the bundled counts and provenance.")
    args = parser.parse_args()

    circuit_path = HERE / "circuit.qasm"
    counts_path = HERE / "counts.json"
    provenance_path = HERE / "provenance.json"
    source = circuit_path.read_text(encoding="utf-8")
    counts = json_text(simulate(source, SHOTS, SEED))
    if not (args.record or args.check):
        print(counts, end="")
        return

    runtime = {"implementation": platform.python_implementation(), "version": platform.python_version()}
    provenance = {
        "version": "shotlog-local-simulator-1",
        "backend": {"provider": "ShotLog", "name": "Local Bell state-vector", "kind": "simulator"},
        "software": {"name": "ShotLog Bell simulator", "version": VERSION},
        "runtime": runtime,
        "shots": SHOTS,
        "seed": SEED,
        "sampler": "Python random.Random.random with inverse-CDF sampling",
        "measurementBitOrder": ["c[1]", "c[0]"],
        "digestEncoding": "UTF-8 with LF line endings",
        "files": {
            "circuit": file_digest(circuit_path.name, source),
            "counts": file_digest(counts_path.name, counts),
            "simulator": file_digest("simulate.py", Path(__file__).read_text(encoding="utf-8")),
        },
    }
    if args.record:
        counts_path.write_text(counts, encoding="utf-8", newline="\n")
        provenance_path.write_text(json_text(provenance), encoding="utf-8", newline="\n")
        print(f"Saved {SHOTS} seeded simulator measurements.")
    else:
        recorded = json.loads(provenance_path.read_text(encoding="utf-8"))
        # A compatible runtime can reproduce a run recorded on a different Python version.
        saved_runtime = recorded.get("runtime")
        runtime_present = isinstance(saved_runtime, dict) and all(
            isinstance(saved_runtime.get(field), str) and saved_runtime[field] for field in runtime
        )
        provenance_matches = runtime_present and {**recorded, "runtime": runtime} == provenance
        if counts_path.read_text(encoding="utf-8") != counts or not provenance_matches:
            parser.exit(1, "The bundled counts or provenance differ from this execution.\n")
        print(f"Verified {SHOTS} seeded shots and three artifact SHA-256 digests.")


if __name__ == "__main__":
    main()
