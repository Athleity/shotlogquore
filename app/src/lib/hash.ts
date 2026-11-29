import { keccak256, toHex } from "viem";
import { canonicalCircuit, canonicalJson, canonicalResult, CIRCUIT_LIMIT, readText, type ResultKind } from "./canonical";

export const hashText = (text: string) => keccak256(toHex(text));
export const hashJson = (value: unknown) => hashText(canonicalJson(value));
export const hashResult = (text: string, kind: ResultKind) => hashText(canonicalResult(text, kind));

export async function hashCircuit(file: File) {
  if (file.size >= CIRCUIT_LIMIT) throw new Error("Choose a circuit file smaller than 1 MB.");
  return hashText(canonicalCircuit(await readText(file)));
}
