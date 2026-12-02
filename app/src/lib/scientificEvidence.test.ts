import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { canonicalCircuit } from "./canonical";
import { hashResult, hashText } from "./hash";
import { inspectManifest } from "./manifest";
import { parseCircuitDiagram, summarizeCounts } from "./scientificEvidence";

const fixtureFolder = new URL("../../../examples/bell-state/", import.meta.url);
const readExample = (name: string) => readFileSync(new URL(name, fixtureFolder), "utf8");
const bellCircuit = readExample("circuit.qasm");

describe("circuit diagram", () => {
  test("tracks Bell gate dependencies and expands a whole-register measurement", () => {
    const diagram = parseCircuitDiagram(bellCircuit);

    expect(diagram.qubits).toEqual(["q[0]", "q[1]"]);
    expect(diagram.depth).toBe(3);
    expect(diagram.columns).toEqual([
      [{ gate: "h", qubits: [0], layer: 1 }],
      [{ gate: "cx", qubits: [0, 1], layer: 2 }],
      [
        { gate: "measure", qubits: [0], bit: "c[0]", layer: 3 },
        { gate: "measure", qubits: [1], bit: "c[1]", layer: 3 },
      ],
    ]);
  });

  test("accounts for classical write order across otherwise independent qubits", () => {
    const diagram = parseCircuitDiagram(`OPENQASM 2.0; // a comment with a semicolon;
      include "qelib1.inc";
      qreg left[1]; qreg right[1]; creg out[1];
      rx(pi / 2) left[0]; z right[0];
      measure left[0] -> out[0];
      measure right[0] -> out[0];`);

    expect(diagram.qubits).toEqual(["left[0]", "right[0]"]);
    expect(diagram.columns.flat().map((operation) => operation.layer)).toEqual([1, 1, 2, 3]);
    expect(diagram.columns[0][0].parameter).toBe("pi / 2");
  });

  test.each<[string, RegExp]>([
    [bellCircuit.replace("OPENQASM 2.0", "OPENQASM 3.0"), /OpenQASM 2\.0/],
    [bellCircuit.replace("h q[0];", "reset q[0];"), /unsupported.*reset/i],
    [bellCircuit.replace("h q[0];", "rx(pi//2) q[0];"), /statement/i],
    [bellCircuit.replace("h q[0];", "h q[2];"), /qubit reference/i],
    [bellCircuit.replace("qreg q[2];", "qreg q[13];"), /at most 12 qubits/i],
    [bellCircuit.replace("creg c[2];", "creg c[1];"), /matching register sizes/i],
    [bellCircuit.replace("cx q[0], q[1];", "cx q[0], q[0];"), /distinct qubits/i],
    [bellCircuit.replace("h q[0];", "h q[0];".repeat(65)), /at most 64 operations/i],
    [bellCircuit.replace("measure q -> c;", "measure q -> c"), /semicolon/i],
  ])("rejects a source outside the preview subset (%#)", (source, reason) => {
    expect(() => parseCircuitDiagram(source)).toThrow(reason);
  });
});

describe("measurement distribution", () => {
  test("keeps explicit zero counts and computes probabilities from the file total", () => {
    const counts = summarizeCounts('{"11":3,"00":1,"01":0}');

    expect(counts).toEqual({
      total: 4,
      rows: [
        { bitstring: "00", count: 1, probability: 0.25 },
        { bitstring: "01", count: 0, probability: 0 },
        { bitstring: "11", count: 3, probability: 0.75 },
      ],
    });
  });

  test("keeps zero-shot counts visible with no probability estimate", () => {
    expect(summarizeCounts('{"00":0}')).toEqual({
      total: 0,
      rows: [{ bitstring: "00", count: 0, probability: null }],
    });
  });

  test.each(['{"00":"0.5","11":"0.5"}', '{"00":1,"00":2}', '{"0":9007199254740991,"1":1}'])(
    "declines counts whose distribution cannot be computed (%#)", (source) => {
      expect(() => summarizeCounts(source)).toThrow();
    },
  );
});

test("the bundled simulator files match the manifest's circuit, result and shot count", () => {
  const counts = readExample("counts.json");
  const manifest = inspectManifest(readExample("manifest.json"));

  expect(manifest.kind).toBe("counts");
  expect(manifest.circuitHash).toBe(hashText(canonicalCircuit(bellCircuit)));
  expect(manifest.resultHash).toBe(hashResult(counts, "counts"));
  expect(manifest.manifest.shots).toBe(summarizeCounts(counts).total);
});
