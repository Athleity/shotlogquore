import { hasLoneSurrogate, parseStrictJson } from "./strictJson";

export type Counts = Record<string, number>;
export type ResultKind = "counts" | "probabilities" | "error-log";
export const CIRCUIT_LIMIT = 1_000_000;

const limits = { circuit: CIRCUIT_LIMIT, result: 5_000_000, manifest: 1_000_000, plan: 1_000_000 };
type ArtifactKind = keyof typeof limits;

function checkSize(size: number, kind: ArtifactKind) {
  const limit = limits[kind];
  const artifact = kind === "manifest" || kind === "plan" ? `${kind} JSON` : `a ${kind} file`;
  if (size === 0) throw new Error(`Choose ${artifact} with content.`);
  if (size >= limit) throw new Error(`Choose ${artifact} smaller than ${limit / 1_000_000} MB.`);
}

export function checkArtifactText(text: string, kind: ArtifactKind) {
  checkSize(text.length, kind);
  // Each UTF-16 code unit needs at most three UTF-8 bytes. Only count bytes near the limit.
  if (text.length * 3 < limits[kind]) return;
  let bytes = 0;
  for (const character of text) {
    const codePoint = character.codePointAt(0)!;
    bytes += codePoint <= 0x7f ? 1 : codePoint <= 0x7ff ? 2 : codePoint <= 0xffff ? 3 : 4;
    if (bytes >= limits[kind]) checkSize(bytes, kind);
  }
}

export async function readText(file: File, kind: ArtifactKind = "result"): Promise<string> {
  checkSize(file.size, kind);
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { throw new Error(`Choose a ${kind} file encoded as UTF-8.`); }
}

export function parseArtifactJson(text: string, kind: Exclude<ArtifactKind, "circuit">): unknown {
  checkArtifactText(text, kind);
  return parseStrictJson(text, kind === "result" ? "result file" : kind);
}

export function canonicalCircuit(text: string): string {
  checkArtifactText(text, "circuit");
  if (hasLoneSurrogate(text) || /[\x00-\x08\x0e-\x1f\x7f]/u.test(text)) {
    throw new Error("Choose a circuit file with UTF-8 plain text.");
  }
  const lines = text.replace(/\r\n/g, "\n").split("\n").map((line) => {
    let end = line.length;
    while (line[end - 1] === " " || line[end - 1] === "\t") end--;
    return line.slice(0, end);
  });
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  if (!lines.length || !lines.some((line) => line.trim())) throw new Error("Choose a circuit file with text in it.");
  return `${lines.join("\n")}\n`;
}

function jsonString(value: string): string {
  if (hasLoneSurrogate(value)) throw new Error("Use valid Unicode in fingerprint text.");
  return JSON.stringify(value);
}

export function canonicalJson(value: unknown): string {
  if (typeof value === "string") return jsonString(value);
  if (value === null || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isSafeInteger(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    // Write the keys in order so integer-like bitstrings keep their sorted positions.
    return `{${Object.keys(record).sort().map((key) => `${jsonString(key)}:${canonicalJson(record[key])}`).join(",")}}`;
  }
  throw new Error("Fingerprint values must use JSON with safe integers and decimal strings.");
}

function resultEntries(text: string): [string, unknown][] {
  const value = parseArtifactJson(text, "result");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Use a JSON object of bitstrings.");
  const entries = Object.entries(value);
  if (!entries.length) throw new Error("Include at least one result.");
  const width = entries[0][0].length;
  if (entries.some(([key]) => key.length !== width || !/^[01]+$/.test(key))) {
    throw new Error("Use bitstring keys of the same length.");
  }
  return entries;
}

export function parseCounts(text: string): Counts {
  return Object.fromEntries(resultEntries(text).map(([key, count]) => {
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) {
      throw new Error("Counts must be non-negative safe integers.");
    }
    return [key, count];
  }));
}

export function totalShots(counts: Counts): number {
  const sum = Object.values(counts).reduce((total, count) => total + count, 0);
  if (!Number.isSafeInteger(sum)) throw new Error("The total number of shots is too large.");
  return sum;
}

export function canonicalResult(text: string, kind: ResultKind): string {
  if (kind === "counts") return canonicalJson(parseCounts(text));
  if (kind === "error-log") {
    checkArtifactText(text, "result");
    if (!/\S/u.test(text)) throw new Error("Choose an error log with content.");
    if (hasLoneSurrogate(text) || text.includes("\u0000")) throw new Error("Choose a UTF-8 text log.");
    return text;
  }
  const probabilities = Object.fromEntries(resultEntries(text).map(([key, probability]) => {
    if (typeof probability !== "string" || !/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(probability)) {
      throw new Error("Enter probabilities as decimal strings between 0 and 1.");
    }
    if (!probability.includes(".")) return [key, probability];
    let end = probability.length;
    while (probability[end - 1] === "0") end--;
    if (probability[end - 1] === ".") end--;
    return [key, probability.slice(0, end)];
  }));
  return canonicalJson(probabilities);
}
