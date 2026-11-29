export type Counts = Record<string, number>;
export type ResultKind = "counts" | "probabilities" | "error-log";
export const CIRCUIT_LIMIT = 1_000_000;

export async function readText(file: File): Promise<string> {
  return new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
}

export function canonicalCircuit(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n").map((line) => line.replace(/[ \t]+$/, ""));
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  if (!lines.length || !lines.some((line) => line.trim())) throw new Error("Choose a circuit file with text in it.");
  return `${lines.join("\n")}\n`;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isSafeInteger(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    // Write the keys in order so integer-like bitstrings keep their sorted positions.
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
  }
  throw new Error("Fingerprint values must use JSON with safe integers and decimal strings.");
}

function resultEntries(text: string): [string, unknown][] {
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("Choose a valid JSON result file."); }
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
  if (kind === "error-log") return text;
  const probabilities = Object.fromEntries(resultEntries(text).map(([key, probability]) => {
    if (typeof probability !== "string" || !/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(probability)) {
      throw new Error("Enter probabilities as decimal strings between 0 and 1.");
    }
    return [key, probability.includes(".") ? probability.replace(/0+$/, "").replace(/\.$/, "") : probability];
  }));
  return canonicalJson(probabilities);
}
