import { keccak256, toHex } from "viem";
import { canonicalCircuit, canonicalJson, canonicalResult, readText, type ResultKind } from "./canonical";

export const hashText = (text: string) => keccak256(toHex(text));
export const hashJson = (value: unknown) => hashText(canonicalJson(value));
export const hashResult = (text: string, kind: ResultKind) => hashText(canonicalResult(text, kind));

export async function hashCircuit(file: File) {
  return hashText(canonicalCircuit(await readText(file, "circuit")));
}
