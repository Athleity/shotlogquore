import { zeroAddress, zeroHash, type Hex } from "viem";
import type { readPlan, readRun } from "./chain";
import { isHash } from "./config";
import { hashJson } from "./hash";
import { isBackendKind } from "./manifest";

export type PlanRun = Pick<Awaited<ReturnType<typeof readRun>>, "author" | "blockNumber" | "manifestHash" | "planHash">;
export type PlanCommitment = Awaited<ReturnType<typeof readPlan>>;

type PlanTiming = { block: bigint; blocksBeforeSubmission: bigint };
type ManifestMaterial = { hash: Hex; manifest: Record<string, unknown> };

type PlanLinkage =
  | { status: "none" }
  | { status: "unavailable"; reason: "plan-lookup" | "plan-not-found" }
  | { status: "unavailable"; reason: "manifest-needed" | "manifest-fingerprint" | "manifest-plan-fields"; timing: PlanTiming }
  | { status: "mismatch"; reason: "plan-author" | "plan-block" }
  | { status: "mismatch"; reason: "plan-fingerprint"; timing: PlanTiming; projectedPlanHash: Hex }
  | { status: "verified"; timing: PlanTiming };

function planObject(value: unknown, fieldCount: number): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === fieldCount;
}

function textField(value: unknown) { return typeof value === "string" && value.trim() !== ""; }

function planFingerprint(manifest: Record<string, unknown>): Hex | null {
  const { circuitHash, backend, shots, software, compilation } = manifest;
  if (!isHash(circuitHash) || typeof shots !== "number" || !Number.isSafeInteger(shots) || shots < 1) return null;
  if (!planObject(backend, 3) || !textField(backend.provider) || !textField(backend.name) ||
      !isBackendKind(backend.kind)) return null;
  if (!planObject(software, 4) || !textField(software.sdk) || !textField(software.sdkVersion) ||
      (software.pythonVersion !== null && !textField(software.pythonVersion)) ||
      (software.lockfileHash !== null && !isHash(software.lockfileHash))) return null;
  if (compilation !== null) {
    if (!planObject(compilation, 3)) return null;
    const { optimizationLevel, layout, routing } = compilation;
    if (optimizationLevel !== null && (typeof optimizationLevel !== "number" ||
        !Number.isSafeInteger(optimizationLevel) || optimizationLevel < 0)) return null;
    if ((layout !== null && !textField(layout)) || (routing !== null && !textField(routing))) return null;
  }
  return hashJson({ circuitHash, backend, shots, software, compilation });
}

export function checkPlanLinkage(run: PlanRun, commitment: PlanCommitment | null, material: ManifestMaterial | null): PlanLinkage {
  if (run.planHash === zeroHash) return { status: "none" };
  if (!commitment) return { status: "unavailable", reason: "plan-lookup" };
  const [author, block] = commitment;
  if (author === zeroAddress) return { status: "unavailable", reason: "plan-not-found" };
  if (author.toLowerCase() !== run.author.toLowerCase()) return { status: "mismatch", reason: "plan-author" };
  if (block >= run.blockNumber) return { status: "mismatch", reason: "plan-block" };

  const timing = { block, blocksBeforeSubmission: run.blockNumber - block };
  if (!material) return { status: "unavailable", reason: "manifest-needed", timing };
  if (material.hash.toLowerCase() !== run.manifestHash.toLowerCase()) {
    return { status: "unavailable", reason: "manifest-fingerprint", timing };
  }
  const projectedPlanHash = planFingerprint(material.manifest);
  if (!projectedPlanHash) return { status: "unavailable", reason: "manifest-plan-fields", timing };
  if (projectedPlanHash !== run.planHash.toLowerCase()) return { status: "mismatch", reason: "plan-fingerprint", timing, projectedPlanHash };
  return { status: "verified", timing };
}
