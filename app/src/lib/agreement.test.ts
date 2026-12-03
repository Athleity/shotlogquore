import { describe, expect, it } from "vitest";
import { compareCounts, } from "./agreement";
import type { Counts } from "./canonical";

describe("compareCounts", () => {
  it("recognizes matching measurement distributions", () => {
    const original: Counts = {
      "0": 500,
      "1": 500,
    };

    const replica: Counts = {
      "1": 1000,
      "0": 1000,
    };

    const result = compareCounts(original, replica);

    expect(result.originalShots).toBe(1000);
    expect(result.replicaShots).toBe(2000);
    expect(result.tvd).toBe(0);
    expect(result.verdict).toBe("Consistent");
    expect(result.p).toBeCloseTo(1, 10);
  });

  it("identifies strongly different distributions", () => {
    const original: Counts = {
      "0": 1000,
      "1": 0,
    };

    const replica: Counts = {
      "0": 0,
      "1": 1000,
    };

    const result = compareCounts(original, replica);

    expect(result.tvd).toBe(1);
    expect(result.p).not.toBeNull();
    expect(result.p!).toBeLessThan(0.01);
    expect(result.verdict).toBe("Inconsistent");
  });

  it("does not certify experiments with insufficient sampling", () => {
    const original: Counts = {
      "0000000000": 1,
    };

    const replica: Counts = {
      "0000000000": 1,
    };

    const result = compareCounts(original, replica);

    expect(result.bound).toBeGreaterThanOrEqual(1);
    expect(result.verdict).toBe("Cannot certify");
  });

  it("handles sparse outcomes without losing observations", () => {
    const original: Counts = {
      "00": 999,
      "01": 1,
    };

    const replica: Counts = {
      "00": 999,
      "10": 1,
    };

    const result = compareCounts(original, replica);

    expect(result.originalShots).toBe(1000);
    expect(result.replicaShots).toBe(1000);
    expect(result.tvd).toBeCloseTo(0.001, 10);
    expect(result.verdict).toBe("Consistent");
  });

  it("rejects zero-total datasets", () => {
    expect(() => compareCounts(
      { "0": 0 },
      { "0": 0 }
    )).toThrow("positive total shot count");
  });

  it("rejects different bitstring widths", () => {
    expect(() => compareCounts(
      { "0": 100 },
      { "00": 100 }
    )).toThrow("same length");
  });
});
