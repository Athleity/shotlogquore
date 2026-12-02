import { beforeAll, describe, expect, it } from "vitest";
import { zeroAddress, zeroHash, type Hex } from "viem";
import { emptyMetadata, inspectManifest, preparePlan, prepareRun, type Metadata } from "./manifest";
import { checkPlanLinkage, type PlanCommitment, type PlanRun } from "./planLinkage";

const author = "0x000000000000000000000000000000000000a11c";
const otherAuthor = "0x0000000000000000000000000000000000000001";
const circuitText = "OPENQASM 2.0;\nqreg q[1];\nh q[0];\n";
const metadata: Metadata = {
  ...emptyMetadata, provider: "Local", backend: "Sampler", backendKind: "simulator", shots: "100",
  sdk: "Example SDK", sdkVersion: "1.0", pythonVersion: "3.12", lockfileHash: `0x${"a".repeat(64)}`,
  optimizationLevel: "1", layout: "[0]", routing: "default",
};
const commitment = [author, 110n, 200n, zeroHash] as const satisfies PlanCommitment;
const result = new File(['{"0":"0.5","1":"0.5"}'], "probabilities.json");
let planHash: Hex;
let signedManifest: ReturnType<typeof inspectManifest>;

async function makeManifest(overrides: Partial<Metadata> = {}, circuit = circuitText, resultFile = result) {
  const draft = await prepareRun({ ...metadata, ...overrides }, new File([circuit], "circuit.qasm"), resultFile, "probabilities", 0);
  return inspectManifest(draft.json);
}

function runRecord(manifestHash = signedManifest.hash): PlanRun {
  return { author, blockNumber: 115n, planHash, manifestHash };
}

beforeAll(async () => {
  const plan = await preparePlan(metadata, new File([circuitText], "circuit.qasm"));
  planHash = plan.planHash;
  signedManifest = await makeManifest();
});

describe("plan linkage", () => {
  it("verifies the canonical plan from the same circuit and settings against its earlier commitment", async () => {
    const manifest = await makeManifest({}, circuitText.replace(/\n/g, "  \r\n"));
    expect(checkPlanLinkage(runRecord(manifest.hash), ["0x000000000000000000000000000000000000A11c", 110n, 200n, zeroHash], manifest))
      .toEqual({ status: "verified", timing: { block: 110n, blocksBeforeSubmission: 5n } });
  });

  it.each<[string, Partial<Metadata>]>([
    ["provider", { provider: "Another provider" }],
    ["backend name", { backend: "Another backend" }],
    ["backend kind", { backendKind: "hardware" }],
    ["shots", { shots: "120" }],
    ["SDK", { sdk: "Another SDK" }],
    ["SDK version", { sdkVersion: "1.1" }],
    ["Python version", { pythonVersion: "3.13" }],
    ["lockfile fingerprint", { lockfileHash: `0x${"b".repeat(64)}` }],
    ["optimization level", { optimizationLevel: "2" }],
    ["layout", { layout: "[1]" }],
    ["routing", { routing: "custom" }],
  ])("detects a different %s even when the run manifest fingerprint matches", async (_label, overrides) => {
    const manifest = await makeManifest(overrides);
    expect(checkPlanLinkage(runRecord(manifest.hash), commitment, manifest)).toMatchObject({
      status: "mismatch", reason: "plan-fingerprint", timing: { block: 110n, blocksBeforeSubmission: 5n },
    });
  });

  it("detects a different circuit fingerprint", async () => {
    const manifest = await makeManifest({}, circuitText.replace("h q[0]", "x q[0]"));
    expect(checkPlanLinkage(runRecord(manifest.hash), commitment, manifest)).toMatchObject({ status: "mismatch", reason: "plan-fingerprint" });
  });

  it("excludes result and post-run metadata from the plan projection", async () => {
    const differentResult = new File(['{"0":"0.25","1":"0.75"}'], "another-result.json");
    const manifest = await makeManifest({ seed: "123", jobId: "test-job", calibrationReference: "test-calibration" }, circuitText, differentResult);
    expect(manifest.hash).not.toBe(signedManifest.hash);
    expect(checkPlanLinkage(runRecord(manifest.hash), commitment, manifest).status).toBe("verified");
  });

  it("keeps a run with no plan reference readable", () => {
    expect(checkPlanLinkage({ ...runRecord(), planHash: zeroHash }, null, signedManifest)).toEqual({ status: "none" });
  });

  it("requires an on-chain lookup", () => {
    expect(checkPlanLinkage(runRecord(), null, signedManifest)).toEqual({ status: "unavailable", reason: "plan-lookup" });
  });

  it("reports a missing commitment", () => {
    expect(checkPlanLinkage(runRecord(), [zeroAddress, 0n, 0n, zeroHash], signedManifest))
      .toEqual({ status: "unavailable", reason: "plan-not-found" });
  });

  it("detects a commitment from a different author", () => {
    expect(checkPlanLinkage(runRecord(), [otherAuthor, 110n, 200n, zeroHash], signedManifest))
      .toEqual({ status: "mismatch", reason: "plan-author" });
  });

  it.each([115n, 116n])("requires the commitment block %s to be earlier than submission", (block) => {
    expect(checkPlanLinkage(runRecord(), [author, block, 200n, zeroHash], signedManifest))
      .toEqual({ status: "mismatch", reason: "plan-block" });
  });

  it("shows the commitment timing while waiting for a manifest", () => {
    expect(checkPlanLinkage(runRecord(), commitment, null)).toMatchObject({
      status: "unavailable", reason: "manifest-needed", timing: { block: 110n, blocksBeforeSubmission: 5n },
    });
  });

  it("does not use plan fields from a manifest whose fingerprint differs from the ledger", async () => {
    const otherManifest = await makeManifest({ jobId: "another-job" });
    expect(checkPlanLinkage(runRecord(), commitment, otherManifest)).toMatchObject({
      status: "unavailable", reason: "manifest-fingerprint",
    });
  });

  it("reports unavailable linkage for a fingerprint-matching manifest without the canonical plan fields", () => {
    const incomplete = inspectManifest(JSON.stringify({
      version: "shotlog-manifest-1", circuitHash: signedManifest.circuitHash, resultHash: signedManifest.resultHash, resultKind: "probabilities",
    }));
    expect(checkPlanLinkage(runRecord(incomplete.hash), commitment, incomplete)).toMatchObject({
      status: "unavailable", reason: "manifest-plan-fields",
    });
  });
});
