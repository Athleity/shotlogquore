import { describe, expect, it } from "vitest";
import { CIRCUIT_LIMIT } from "./canonical";
import {
  hashCircuit,
  hashJson,
  hashResult,
  hashText,
} from "./hash";

describe("hashText", () => {
  it("uses the expected Keccak-256 fingerprint", () => {
    expect(hashText("abc")).toBe(
      "0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45"
    );
  });

  it("produces different fingerprints for different text", () => {
    expect(hashText("circuit A")).not.toBe(hashText("circuit B"));
  });
});

describe("hashJson", () => {
  it("produces identical hashes regardless of object key order", () => {
    expect(hashJson({ b: 2, a: 1 })).toBe(
      hashJson({ a: 1, b: 2 })
    );
  });

  it("changes when the data changes", () => {
    expect(hashJson({ shots: 100 })).not.toBe(
      hashJson({ shots: 101 })
    );
  });
});

describe("hashResult", () => {
  it("normalizes counts before hashing", () => {
    expect(hashResult('{"1":50,"0":50}', "counts")).toBe(
      hashResult('{"0":50,"1":50}', "counts")
    );
  });

  it("normalizes probability values before hashing", () => {
    expect(hashResult('{"0":"0.5000","1":"0.5000"}', "probabilities"))
      .toBe(hashResult('{"1":"0.5","0":"0.5"}', "probabilities"));
  });

  it("rejects invalid result data", () => {
    expect(() => hashResult('{"0":-1}', "counts")).toThrow();
  });
});

describe("hashCircuit", () => {
  it("gives equivalent circuits identical fingerprints", async () => {
    const first = new File(
      ["OPENQASM 2.0;\nh q[0];\n"],
      "first.qasm"
    );

    const second = new File(
      ["OPENQASM 2.0;\r\nh q[0];   \r\n"],
      "second.qasm"
    );

    await expect(hashCircuit(first)).resolves.toBe(
      await hashCircuit(second)
    );
  });

  it("rejects files at or above the circuit size limit", async () => {
    const file = new File(
      ["x".repeat(CIRCUIT_LIMIT)],
      "large.qasm"
    );

    await expect(hashCircuit(file)).rejects.toThrow("smaller than 1 MB");
  });

  it("rejects empty circuit files", async () => {
    const file = new File(["  \n\n"], "empty.qasm");

    await expect(hashCircuit(file)).rejects.toThrow();
  });
});
