import { zeroHash, type Hex } from "viem";
import { canonicalJson, checkArtifactText, parseArtifactJson, parseCounts, readText, totalShots, type ResultKind } from "./canonical";
import { isHash } from "./config";
import { hashCircuit, hashJson, hashResult, hashText } from "./hash";
import type { Outcome } from "./message";

export const fields = ["provider", "backend", "backendKind", "shots", "sdk", "sdkVersion", "pythonVersion", "lockfileHash",
  "seed", "jobId", "startedAt", "finishedAt", "optimizationLevel", "layout", "routing", "calibrationReference",
  "association", "observedAt", "title", "description"] as const;
export type Metadata = Record<(typeof fields)[number], string>;
export const backendKinds = ["hardware", "simulator", "classical", "other"] as const;
export function isBackendKind(value: unknown): value is (typeof backendKinds)[number] {
  return backendKinds.some((kind) => kind === value);
}
export const associations = ["provider_linked", "configuration_linked", "timestamp_matched", "nearest_available",
  "current_at_retrieval", "unavailable"] as const;
export const emptyMetadata: Metadata = {
  provider: "", backend: "", backendKind: "", shots: "", sdk: "", sdkVersion: "", pythonVersion: "", lockfileHash: "",
  seed: "", jobId: "", startedAt: "", finishedAt: "", optimizationLevel: "", layout: "", routing: "",
  calibrationReference: "", association: "unavailable", observedAt: "", title: "", description: "",
};

export class FieldError extends Error {
  constructor(readonly field: string, message: string) { super(message); }
}

function required(value: string, field: string, message: string) {
  if (!value.trim()) throw new FieldError(field, message);
  return value.trim();
}

function integer(text: string, field: string, label: string, minimum: number) {
  const value = Number(text);
  if (!/^-?\d+$/.test(text.trim()) || !Number.isSafeInteger(value) || value < minimum) {
    throw new FieldError(field, `${label} must be a whole number of at least ${minimum}.`);
  }
  return value;
}

function optional(value: string | undefined) { return value?.trim() || null; }

function timestamp(meta: Metadata, field: "startedAt" | "finishedAt" | "observedAt") {
  const value = optional(meta[field]);
  if (!value) return null;
  const date = value.slice(0, 10);
  const midnight = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:[0-5]\d)$/.test(value) ||
      !Number.isFinite(Date.parse(value)) || !Number.isFinite(midnight.valueOf()) || midnight.toISOString().slice(0, 10) !== date) {
    throw new FieldError(field, "Enter an ISO 8601 date and time with a time zone, such as 2026-12-02T10:30:00Z.");
  }
  return value;
}

function preRun(meta: Metadata, circuitHash: Hex) {
  const provider = required(meta.provider, "provider", "Enter the provider or simulator.");
  const name = required(meta.backend, "backend", "Enter the backend name.");
  const kind = meta.backendKind;
  if (!isBackendKind(kind)) throw new FieldError("backendKind", "Choose an execution type.");
  const shots = integer(meta.shots, "shots", "Shots", 1);
  const sdk = required(meta.sdk, "sdk", "Enter the SDK or software name.");
  const sdkVersion = required(meta.sdkVersion, "sdkVersion", "Enter the software version.");
  const lockfileHash = optional(meta.lockfileHash);
  if (lockfileHash && !isHash(lockfileHash)) throw new FieldError("lockfileHash", "Enter a 32-byte hexadecimal hash.");
  const optimizationLevel = optional(meta.optimizationLevel) === null ? null :
    integer(meta.optimizationLevel, "optimizationLevel", "Optimization level", 0);
  const layout = optional(meta.layout);
  const routing = optional(meta.routing);
  const compilation = optimizationLevel === null && layout === null && routing === null ? null : { optimizationLevel, layout, routing };
  return { circuitHash, backend: { provider, name, kind }, shots,
    software: { sdk, sdkVersion, pythonVersion: optional(meta.pythonVersion), lockfileHash: lockfileHash?.toLowerCase() ?? null }, compilation };
}

async function circuitFingerprint(file: File | null) {
  if (!file) throw new FieldError("circuit", "Choose a circuit file.");
  try { return await hashCircuit(file); }
  catch (error) { throw new FieldError("circuit", error instanceof Error ? error.message : "The circuit file could not be read."); }
}

export async function preparePlan(meta: Metadata, circuit: File | null) {
  const circuitHash = await circuitFingerprint(circuit);
  const plan = preRun(meta, circuitHash);
  const json = canonicalJson(plan);
  checkArtifactText(json, "plan");
  return { circuitHash, planHash: hashText(json), json };
}

export async function prepareRun(meta: Metadata, circuit: File | null, result: File | null, kind: ResultKind, outcome: Outcome) {
  const circuitHash = await circuitFingerprint(circuit);
  const plan = preRun(meta, circuitHash);
  if (!result && outcome === 0) throw new FieldError("result", "Choose a result file for a completed run.");
  if (kind === "error-log" && outcome === 0) throw new FieldError("result", "Choose counts or probabilities for a completed run.");
  let resultHash: Hex = zeroHash;
  if (result) {
    try {
      const text = await readText(result, "result");
      if (kind === "counts") {
        const counts = parseCounts(text);
        if (totalShots(counts) !== plan.shots) {
          throw new FieldError("shots", "The shot count must match the total in your counts file.");
        }
        resultHash = hashJson(counts);
      } else {
        resultHash = hashResult(text, kind);
      }
    } catch (error) {
      if (error instanceof FieldError) throw error;
      throw new FieldError("result", error instanceof Error ? error.message : "The result file could not be read.");
    }
  }
  const seed = optional(meta.seed) === null ? null : integer(meta.seed, "seed", "Simulator seed", 0);
  const reference = optional(meta.calibrationReference);
  const observedAt = timestamp(meta, "observedAt");
  const calibration = reference || observedAt ? { reference, association: meta.association, observedAt } : null;
  const startedAt = timestamp(meta, "startedAt");
  const finishedAt = timestamp(meta, "finishedAt");
  if (startedAt && finishedAt && Date.parse(startedAt) > Date.parse(finishedAt)) {
    throw new FieldError("finishedAt", "Finish time must be at or after start time.");
  }
  const title = optional(meta.title);
  const description = optional(meta.description);
  const manifest = {
    version: "shotlog-manifest-1", ...plan, resultHash, resultKind: kind, seed, calibration,
    jobId: optional(meta.jobId), startedAt, finishedAt,
    ...(title ? { title } : {}), ...(description ? { description } : {}),
  };
  const evidence = Object.fromEntries(Object.entries(manifest).map(([field, value]) => [field,
    value === null || (field === "resultHash" && !result) ? "unavailable" :
      field === "circuitHash" || field === "resultHash" ? "derived" : "application_captured"]));
  const json = canonicalJson({ ...manifest, evidence });
  checkArtifactText(json, "manifest");
  return { circuitHash, resultHash, manifestHash: hashText(json), planHash: hashJson(plan), json };
}

export function inspectManifest(text: string) {
  const value = parseArtifactJson(text, "manifest");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Choose a ShotLog manifest.");
  const row = value as Record<string, unknown>;
  if (row.version !== "shotlog-manifest-1" || !isHash(row.circuitHash) || !isHash(row.resultHash) ||
      (row.resultKind !== "counts" && row.resultKind !== "probabilities" && row.resultKind !== "error-log")) {
    throw new Error("Choose a version 1 ShotLog manifest.");
  }
  const kind: ResultKind = row.resultKind;
  const json = canonicalJson(row);
  return { hash: hashText(json), circuitHash: row.circuitHash.toLowerCase() as Hex, resultHash: row.resultHash.toLowerCase() as Hex,
    kind, json, manifest: row };
}
