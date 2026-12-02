import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { hashCircuit, hashResult } from "./hash";
import {
  emptyMetadata,
  inspectManifest,
  preparePlan,
  prepareRun,
  type Metadata,
} from "./manifest";

function makeMetadata(overrides: Partial<Metadata> = {}): Metadata {
  return {
    ...emptyMetadata,
    provider: "Local demo",
    backend: "Node.js custom sampler",
    backendKind: "simulator",
    shots: "100",
    sdk: "Node.js custom sampling script",
    sdkVersion: "v26.8.1",
    ...overrides,
  };
}

function makeCircuit(text = [
  "OPENQASM 2.0;",
  'include "qelib1.inc";',
  "qreg q[1];",
  "creg c[1];",
  "h q[0];",
  "measure q[0] -> c[0];",
  "",
].join("\n")) {
  return new File([text], "circuit.qasm", {
    type: "text/plain",
  });
}

function makeCounts(text = '{"0":50,"1":50}') {
  return new File([text], "counts.json", {
    type: "application/json",
  });
}

describe("preparePlan", () => {
  it("creates a deterministic plan for the same experiment", async () => {
    const first = await preparePlan(
      makeMetadata(),
      makeCircuit()
    );

    const second = await preparePlan(
      makeMetadata(),
      makeCircuit(
        'OPENQASM 2.0;\r\ninclude "qelib1.inc";\r\nqreg q[1];\r\ncreg c[1];\r\nh q[0];\r\nmeasure q[0] -> c[0];   \r\n'
      )
    );

    expect(first.circuitHash).toBe(second.circuitHash);
    expect(first.planHash).toBe(second.planHash);
    expect(first.json).toBe(second.json);
  });

  it("records the backend, shots and software metadata", async () => {
    const result = await preparePlan(
      makeMetadata(),
      makeCircuit()
    );

    const plan = JSON.parse(result.json);

    expect(plan.backend).toEqual({
      provider: "Local demo",
      name: "Node.js custom sampler",
      kind: "simulator",
    });

    expect(plan.shots).toBe(100);

    expect(plan.software).toMatchObject({
      sdk: "Node.js custom sampling script",
      sdkVersion: "v26.8.1",
      pythonVersion: null,
      lockfileHash: null,
    });

    expect(result.circuitHash).toMatch(/^0x[0-9a-f]{64}$/i);
    expect(result.planHash).toMatch(/^0x[0-9a-f]{64}$/i);
  });

  it("rejects a missing circuit file", async () => {
    await expect(
      preparePlan(makeMetadata(), null)
    ).rejects.toMatchObject({
      field: "circuit",
    });
  });

  it("rejects a missing provider", async () => {
    await expect(
      preparePlan(makeMetadata({ provider: " " }), makeCircuit())
    ).rejects.toMatchObject({
      field: "provider",
    });
  });

  it("rejects an unsupported backend type", async () => {
    await expect(
      preparePlan(
        makeMetadata({ backendKind: "unknown" }),
        makeCircuit()
      )
    ).rejects.toMatchObject({
      field: "backendKind",
    });
  });

  it.each(["", "0", "-1", "1.5", "abc", "9007199254740992"])(
    "rejects invalid shot counts: %s",
    async (shots) => {
      await expect(
        preparePlan(makeMetadata({ shots }), makeCircuit())
      ).rejects.toMatchObject({
        field: "shots",
      });
    }
  );

  it("rejects a malformed lockfile fingerprint", async () => {
    await expect(
      preparePlan(
        makeMetadata({ lockfileHash: "0x1234" }),
        makeCircuit()
      )
    ).rejects.toMatchObject({
      field: "lockfileHash",
    });
  });
});

describe("prepareRun", () => {
  it("creates a complete counts manifest with derived fingerprints", async () => {
    const result = await prepareRun(
      makeMetadata(),
      makeCircuit(),
      makeCounts(),
      "counts",
      0
    );

    const manifest = JSON.parse(result.json);

    expect(manifest.version).toBe("shotlog-manifest-1");
    expect(manifest.resultKind).toBe("counts");
    expect(manifest.shots).toBe(100);
    expect(manifest.circuitHash).toBe(result.circuitHash);
    expect(manifest.resultHash).toBe(result.resultHash);

    expect(manifest.backend.kind).toBe("simulator");

    expect(manifest.evidence.circuitHash).toBe("derived");
    expect(manifest.evidence.resultHash).toBe("derived");

    expect(result.manifestHash).toMatch(/^0x[0-9a-f]{64}$/i);
    expect(result.planHash).toMatch(/^0x[0-9a-f]{64}$/i);
  });

  it("rejects a completed run without a result file", async () => {
    await expect(
      prepareRun(
        makeMetadata(),
        makeCircuit(),
        null,
        "counts",
        0
      )
    ).rejects.toMatchObject({
      field: "result",
    });
  });

  it("rejects error logs as completed experiment results", async () => {
    const errorLog = new File(
      ["Backend execution failed"],
      "error.log"
    );

    await expect(
      prepareRun(
        makeMetadata(),
        makeCircuit(),
        errorLog,
        "error-log",
        0
      )
    ).rejects.toMatchObject({
      field: "result",
    });
  });

  it("rejects counts whose total differs from the planned shots", async () => {
    await expect(
      prepareRun(
        makeMetadata(),
        makeCircuit(),
        makeCounts('{"0":50,"1":49}'),
        "counts",
        0
      )
    ).rejects.toMatchObject({
      field: "shots",
    });
  });

  it("rejects invalid JSON result files", async () => {
    await expect(
      prepareRun(
        makeMetadata(),
        makeCircuit(),
        makeCounts("not-json"),
        "counts",
        0
      )
    ).rejects.toMatchObject({
      field: "result",
    });
  });

  it("rejects negative simulator seeds", async () => {
    await expect(
      prepareRun(
        makeMetadata({ seed: "-1" }),
        makeCircuit(),
        makeCounts(),
        "counts",
        0
      )
    ).rejects.toMatchObject({
      field: "seed",
    });
  });
});

describe("inspectManifest", () => {
  it("matches the circuit, counts and manifest fingerprints for Diana Run 1", async () => {
    const [manifest, circuit, counts] = await Promise.all([
      readFile(new URL("../../../shotlog-hadamard-manifest.json", import.meta.url), "utf8"),
      readFile(new URL("../../../shotlog-hadamard.qasm", import.meta.url), "utf8"),
      readFile(new URL("../../../shotlog-hadamard-counts.json", import.meta.url), "utf8"),
    ]);
    const published = inspectManifest(manifest);

    expect(published.hash).toBe("0x19735362633b6bcee7f88809137454ca09d3aef0d2b3b06a4c92112bf41a2c83");
    await expect(hashCircuit(new File([circuit], "shotlog-hadamard.qasm"))).resolves.toBe(published.circuitHash);
    expect(hashResult(counts, published.kind)).toBe(published.resultHash);
  });

  it("reconstructs the fingerprint of a prepared manifest", async () => {
    const prepared = await prepareRun(
      makeMetadata(),
      makeCircuit(),
      makeCounts(),
      "counts",
      0
    );

    const inspected = inspectManifest(prepared.json);

    expect(inspected.hash).toBe(prepared.manifestHash);
    expect(inspected.circuitHash).toBe(prepared.circuitHash);
    expect(inspected.resultHash).toBe(prepared.resultHash);
    expect(inspected.kind).toBe("counts");
  });

  it("detects changes to a manifest through its fingerprint", async () => {
    const prepared = await prepareRun(
      makeMetadata(),
      makeCircuit(),
      makeCounts(),
      "counts",
      0
    );

    const modified = JSON.parse(prepared.json);
    modified.shots = 101;

    const inspected = inspectManifest(JSON.stringify(modified));

    expect(inspected.hash).not.toBe(prepared.manifestHash);
  });

  it("rejects invalid JSON", () => {
    expect(() => inspectManifest("not-json")).toThrow(
      "valid JSON manifest"
    );
  });

  it.each([
    "null",
    "[]",
    "{}",
    '{"version":"shotlog-manifest-2"}',
    '{"version":"shotlog-manifest-1","circuitHash":"bad","resultHash":"bad","resultKind":"counts"}',
    '{"version":"shotlog-manifest-1","circuitHash":"0x' + "a".repeat(64) + '","resultHash":"0x' + "b".repeat(64) + '","resultKind":"unknown"}',
  ])("rejects invalid manifest content: %s", (text) => {
    expect(() => inspectManifest(text)).toThrow();
  });
});
