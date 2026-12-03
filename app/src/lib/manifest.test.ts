import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { hashCircuit, hashResult, hashText } from "./hash";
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
  it("rejects a generated plan outside the plan verification byte limit", async () => {
    await expect(preparePlan(makeMetadata({ provider: "x".repeat(1_000_000) }), makeCircuit())).rejects.toThrow(/plan JSON smaller than 1 MB/i);
  });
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

  it.each(["hardware", "simulator", "classical", "other"] as const)(
    "accepts every supported backend type: %s",
    async (backendKind) => {
      const prepared = await preparePlan(
        makeMetadata({ backendKind }),
        makeCircuit()
      );
      expect(JSON.parse(prepared.json).backend.kind).toBe(backendKind);
    }
  );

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

it("rejects a generated manifest outside the manifest verification byte limit", async () => {
  await expect(prepareRun(makeMetadata({ description: "x".repeat(1_000_000) }), makeCircuit(), makeCounts(), "counts", 0))
    .rejects.toThrow(/manifest JSON smaller than 1 MB/i);
});

it("commits supplied public identity without changing the plan fingerprint", async () => {
  const meta = makeMetadata({ backendKind: "classical" });
  const { planHash } = await preparePlan(meta, makeCircuit());
  const { json } = await prepareRun({ ...meta, title: "Count demonstration", description: "Classical test only" }, makeCircuit(), makeCounts(), "counts", 0);
  const run = await prepareRun(meta, makeCircuit(), makeCounts(), "counts", 0);
  expect(run.planHash).toBe(planHash);
  expect(inspectManifest(json).manifest).toMatchObject({ title: "Count demonstration", description: "Classical test only", backend: { kind: "classical" } });
  expect(inspectManifest(run.json).manifest).not.toHaveProperty("title");
});

it("preserves the exact historical JSON case while reading fingerprint values as bytes", async () => {
  const { json } = await prepareRun(makeMetadata(), makeCircuit(), makeCounts(), "counts", 0);
  const old = inspectManifest(json);
  const uppercase = old.circuitHash.slice(2).toUpperCase();
  const material = inspectManifest(json.replace(old.circuitHash, `0x${uppercase}`));
  expect(material.json).toContain(uppercase);
  expect(material.hash).not.toBe(old.hash);
  expect(material.circuitHash).toBe(old.circuitHash);
});

it.each(["2026-02-30T12:00:00Z", "2026-12-02T12:00:00"])("rejects new submission timestamp %s", async (startedAt) => {
  await expect(prepareRun(makeMetadata({ startedAt }), makeCircuit(), makeCounts(), "counts", 0)).rejects.toThrow(/ISO 8601/i);
});

it("compares execution timestamps across offsets", async () => {
  const startedAt = "2026-12-02T16:00:00+05:30";
  const finishedAt = "2026-12-02T10:25:00Z";
  await expect(prepareRun(makeMetadata({ startedAt, finishedAt }), makeCircuit(), makeCounts(), "counts", 0)).rejects.toThrow(/finish time/i);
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

  it("fingerprints decimal-string probabilities from a file with a generic media type", async () => {
    const result = new File(['{"1":"0.5000", "0":"0.5"}'], "quantum-output", { type: "application/octet-stream" });
    const prepared = await prepareRun(makeMetadata(), makeCircuit(), result, "probabilities", 0);

    expect(prepared.resultHash).toBe(hashText('{"0":"0.5","1":"0.5"}'));
    expect(inspectManifest(prepared.json).kind).toBe("probabilities");
  });

  it("fingerprints an aborted run's UTF-8 error log with its original line endings", async () => {
    const log = "Timed out\r\nTry again\n";
    const result = new File([log], "attempt.log");
    const prepared = await prepareRun(makeMetadata(), makeCircuit(), result, "error-log", 2);

    expect(prepared.resultHash).toBe(hashText(log));
    expect(inspectManifest(prepared.json).kind).toBe("error-log");
  });

  it("rejects an oversized result before reading it during run preparation", async () => {
    const mockResult = makeCounts();
    vi.spyOn(mockResult, "size", "get").mockReturnValue(5_000_000);
    const read = vi.spyOn(mockResult, "arrayBuffer");

    await expect(prepareRun(makeMetadata(), makeCircuit(), mockResult, "counts", 0)).rejects.toMatchObject({ field: "result" });
    expect(read).not.toHaveBeenCalled();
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
  const mockManifest = JSON.stringify({
    version: "shotlog-manifest-1",
    circuitHash: `0x${"a".repeat(64)}`,
    resultHash: `0x${"b".repeat(64)}`,
    resultKind: "counts",
  });

  function withMetadata(metadata: string) {
    return `${mockManifest.slice(0, -1)},"metadata":${metadata}}`;
  }

  it("matches the circuit, counts and manifest fingerprints for Diana Run 1", async () => {
    const [manifest, circuit, counts] = await Promise.all([
      readFile(new URL("../../../examples/hadamard-run-1/manifest.json", import.meta.url), "utf8"),
      readFile(new URL("../../../examples/hadamard-run-1/circuit.qasm", import.meta.url), "utf8"),
      readFile(new URL("../../../examples/hadamard-run-1/counts.json", import.meta.url), "utf8"),
    ]);
    const published = inspectManifest(manifest);

    expect(published.hash).toBe("0x19735362633b6bcee7f88809137454ca09d3aef0d2b3b06a4c92112bf41a2c83");
    expect(published.circuitHash).toBe("0xf63e393c33c4cd6ca99ba860797c9d61d46fc74b83e868c22282916bf8128fe2");
    expect(published.resultHash).toBe("0x1e4dd5367cf92a598846daeb27f71c5a5146650e45c651c04e7150ecbd91af10");
    await expect(hashCircuit(new File([circuit], "circuit.qasm"))).resolves.toBe(published.circuitHash);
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

  it("rejects duplicate decoded names inside nested manifest objects", () => {
    const text = withMetadata(String.raw`[{"shots":1,"\u0073hots":2}]`);

    expect(() => inspectManifest(text)).toThrow("duplicate object keys");
  });

  it("canonicalizes valid Unicode and allows the same name in separate objects", () => {
    const escaped = withMetadata(String.raw`[{"name":"\uD83D\uDE00"},{"name":"\u00e9"}]`);
    const literal = withMetadata('[{"name":"😀"},{"name":"é"}]');

    expect(inspectManifest(escaped).json).toBe(inspectManifest(literal).json);
  });

  it.each([
    ["escaped surrogate in a value", String.raw`"\uD800"`],
    ["raw surrogate in a value", '"\uD800"'],
    ["raw surrogate paired only after escape decoding", '"\uD83D\\uDE00"'],
    ["escaped surrogate in an object name", String.raw`{"\uDC00":1}`],
  ])("rejects malformed Unicode in a manifest: %s", (_, metadata) => {
    expect(() => inspectManifest(withMetadata(metadata))).toThrow("valid Unicode");
  });

  it("rejects numeric precision loss before converting manifest numbers", () => {
    expect(() => inspectManifest(withMetadata("1.00000000000000001"))).toThrow("safe integers");
  });

  it("rejects deeply nested manifests before canonicalizing them", () => {
    const text = withMetadata(`${"[".repeat(32)}0${"]".repeat(32)}`);

    expect(() => inspectManifest(text)).toThrow("nesting levels");
  });

  it("rejects manifests with too many JSON entries", () => {
    const text = withMetadata(`[${"0,".repeat(200_000)}0]`);

    expect(() => inspectManifest(text)).toThrow("too many JSON entries");
  });

  it("rejects pasted manifests over the UTF-8 byte limit", () => {
    const text = withMetadata(`"${"é".repeat(500_000)}"`);

    expect(() => inspectManifest(text)).toThrow("smaller than 1 MB");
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
