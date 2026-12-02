import { describe, expect, it, vi } from "vitest";
import {
  canonicalCircuit,
  canonicalJson,
  canonicalResult,
  parseCounts,
  readText,
  totalShots,
} from "./canonical";

describe("canonicalCircuit", () => {
  it("normalizes Windows and Unix line endings", () => {
    const windows = "OPENQASM 2.0;\r\nh q[0];\r\n";
    const unix = "OPENQASM 2.0;\nh q[0];\n";

    expect(canonicalCircuit(windows)).toBe(unix);
  });

  it("removes trailing spaces and blank lines", () => {
    expect(canonicalCircuit("h q[0];   \nmeasure q[0] -> c[0];\t\n\n"))
      .toBe("h q[0];\nmeasure q[0] -> c[0];\n");
  });

  it("always returns a final newline", () => {
    expect(canonicalCircuit("h q[0];")).toBe("h q[0];\n");
  });

  it.each(["", "   ", "\n\t\n"])(
    "rejects empty circuit content: %s",
    (text) => {
      expect(() => canonicalCircuit(text)).toThrow();
    }
  );

  it("rejects binary control characters in circuit text", () => {
    expect(() => canonicalCircuit("OPENQASM 2.0;\u0000")).toThrow("plain text");
  });
});

describe("canonicalJson", () => {
  it("sorts object keys recursively", () => {
    expect(
      canonicalJson({
        z: 3,
        a: {
          y: true,
          b: false,
        },
      })
    ).toBe('{"a":{"b":false,"y":true},"z":3}');
  });

  it("preserves array order", () => {
    expect(canonicalJson([3, 1, 2])).toBe("[3,1,2]");
  });

  it("serializes safe integers and primitive values", () => {
    expect(canonicalJson({
      number: 42,
      text: "ShotLog",
      enabled: true,
      empty: null,
    })).toBe('{"empty":null,"enabled":true,"number":42,"text":"ShotLog"}');
  });

  it.each([
    1.5,
    Number.MAX_SAFE_INTEGER + 1,
    undefined,
    NaN,
    Infinity,
  ])("rejects unsupported JSON values: %s", (value) => {
    expect(() => canonicalJson(value)).toThrow();
  });

  it("rejects undefined object properties", () => {
    expect(() => canonicalJson({ value: undefined })).toThrow();
  });
});

describe("parseCounts", () => {
  it("parses valid measurement counts", () => {
    expect(parseCounts('{"00":250,"01":250,"10":300,"11":200}'))
      .toEqual({
        "00": 250,
        "01": 250,
        "10": 300,
        "11": 200,
      });
  });

  it("accepts zero counts", () => {
    expect(parseCounts('{"0":100,"1":0}')).toEqual({
      "0": 100,
      "1": 0,
    });
  });

  it("accepts decoded bitstrings and the largest safe count", () => {
    expect(canonicalResult(String.raw`{"\u0031":0,"0":9007199254740991}`, "counts"))
      .toBe('{"0":9007199254740991,"1":0}');
  });

  it.each([
    '{"0":1,"0":2}',
    String.raw`{"0":1,"\u0030":2}`,
  ])("rejects duplicate decoded count keys: %s", (text) => {
    expect(() => parseCounts(text)).toThrow("duplicate object keys");
  });

  it.each(["-0", "-0.0", "1e-400", "9007199254740992", "1.00000000000000001", "0.99999999999999999"])(
    "rejects unsupported count number tokens: %s",
    (number) => {
      expect(() => parseCounts(`{"0":${number}}`)).toThrow("safe integers");
    }
  );

  it.each(["1.0", "1e0", "1000e-3", "0.01e2"])("retains the historical fingerprint for exact integer token %s", (number) => {
    expect(canonicalResult(`{"0":${number}}`, "counts")).toBe('{"0":1}');
  });

  it.each([
    "not-json",
    "null",
    "[]",
    '"text"',
    "{}",
    '{"0":1,"10":2}',
    '{"x":1}',
    '{"":1}',
    '{"0":-1}',
    '{"0":1.5}',
    '{"0":"1"}',
    '{"0":01}',
    '{"0":+1}',
    '{"0":NaN}',
    '{"0":Infinity}',
    '{"0":1,}',
    '\u00a0{"0":1}',
  ])("rejects malformed counts: %s", (text) => {
    expect(() => parseCounts(text)).toThrow();
  });
});

describe("totalShots", () => {
  it("calculates the total number of shots", () => {
    expect(totalShots({
      "0": 497,
      "1": 503,
    })).toBe(1000);
  });

  it("rejects totals that exceed the safe integer limit", () => {
    expect(() => totalShots({
      "0": Number.MAX_SAFE_INTEGER,
      "1": 1,
    })).toThrow("too large");
  });
});

describe("canonicalResult", () => {
  it("sorts count keys consistently", () => {
    expect(canonicalResult('{"1":500,"0":500}', "counts"))
      .toBe('{"0":500,"1":500}');
  });

  it("normalizes probability decimal representations", () => {
    expect(
      canonicalResult(
        '{"1":"0.5000","0":"0.500"}',
        "probabilities"
      )
    ).toBe('{"0":"0.5","1":"0.5"}');
  });

  it("normalizes zero and one probabilities", () => {
    expect(
      canonicalResult(
        '{"0":"0.000","1":"1.000"}',
        "probabilities"
      )
    ).toBe('{"0":"0","1":"1"}');
  });

  it("preserves error-log text exactly", () => {
    const log = "Execution failed\r\nBackend timeout\n";

    expect(canonicalResult(log, "error-log")).toBe(log);
  });

  it.each(["", "\n\t", "Backend\u0000timeout"])("rejects an empty or binary error log", (text) => {
    expect(() => canonicalResult(text, "error-log")).toThrow();
  });

  it("rejects duplicate decoded probability keys", () => {
    expect(() => canonicalResult(String.raw`{"1":"0.5","\u0031":"0.75"}`, "probabilities"))
      .toThrow("duplicate object keys");
  });

  it.each([
    '{"0":0.5}',
    '{"0":"1.1"}',
    '{"0":"-0.1"}',
    '{"0":".5"}',
    '{"0":"01"}',
    '{"0":"1.001"}',
  ])("rejects invalid probabilities: %s", (text) => {
    expect(() => canonicalResult(text, "probabilities")).toThrow();
  });
});

describe("readText", () => {
  it("reads valid UTF-8 files", async () => {
    const file = new File(["ShotLog test"], "test.txt");

    await expect(readText(file)).resolves.toBe("ShotLog test");
  });

  it("rejects invalid UTF-8 instead of silently replacing bytes", async () => {
    const file = new File(
      [new Uint8Array([0xff, 0xfe])],
      "invalid.txt"
    );

    await expect(readText(file)).rejects.toThrow();
  });

  it.each([
    ["circuit", 1_000_000, "1 MB"],
    ["result", 5_000_000, "5 MB"],
    ["manifest", 1_000_000, "1 MB"],
    ["plan", 1_000_000, "1 MB"],
  ] as const)("rejects an oversized %s file before reading", async (kind, size, label) => {
    const mockFile = new File([], `${kind}.txt`);
    vi.spyOn(mockFile, "size", "get").mockReturnValue(size);
    const read = vi.spyOn(mockFile, "arrayBuffer");

    await expect(readText(mockFile, kind)).rejects.toThrow(`smaller than ${label}`);
    expect(read).not.toHaveBeenCalled();
  });

  it("rejects a zero-byte file before reading", async () => {
    const file = new File([], "empty.json");
    const read = vi.spyOn(file, "arrayBuffer");

    await expect(readText(file)).rejects.toThrow("with content");
    expect(read).not.toHaveBeenCalled();
  });
});
