import { BaseError, ContractFunctionRevertedError, decodeErrorResult, isHex } from "viem";
import { shotLogAbi } from "./shotlogAbi";

const contractMessages: Record<string, string> = {
  NotRegistered: "Register a post-quantum key in QoreX first.",
  WrongAlgorithm: "ShotLog needs an ML-DSA-87 key.",
  PossessionNotProven: "This key has no proof of possession. Complete registration before signing.",
  BadSignature: "The signature does not match the current message. Prepare and sign it again.",
  PrecompileUnavailable: "The post-quantum check is unavailable on diana. Try again after checking the network.",
  NoSuchRun: "No run exists with this ID.",
  AuthorCannotAttest: "A different account must attest to this run.",
  AlreadyAttested: "This account already attested to this run.",
  EmptyHash: "A required fingerprint is empty. Check the selected files.",
  RunNotCompleted: "Attestations are available for completed runs.",
  PlanExists: "This plan is already committed. Attach its hash if it belongs to this account.",
  PlanNotFound: "No committed plan matches that hash.",
  PlanNotYours: "Only the plan's author can attach it to a run.",
  PlanTooRecent: "Wait until a block after the plan commitment before submitting the run.",
};

export type Issue = { message: string; detail?: string };

function revertName(error: unknown): string | undefined {
  if (error instanceof ContractFunctionRevertedError) return error.data?.errorName;
  if (!error || typeof error !== "object" || !("data" in error) || !isHex(error.data)) return undefined;
  try { return decodeErrorResult({ abi: shotLogAbi, data: error.data }).errorName; }
  catch { return undefined; }
}

export function explain(error: unknown): Issue {
  const detail = error instanceof Error ? error.message : String(error);
  const raw = detail.slice(0, 2000);
  const code = error && typeof error === "object" && "code" in error ? Number(error.code) : undefined;
  const reverted = error instanceof BaseError ? error.walk((cause) => !!revertName(cause)) : error;
  const name = revertName(reverted);
  const known = name && contractMessages[name] ? name : Object.keys(contractMessages).find((key) => detail.includes(key));
  if (known) return { message: contractMessages[known], detail: raw };
  if (code === 4001 || /user rejected|user denied|request rejected/i.test(detail)) return { message: "The wallet request was cancelled." };
  if (/nonce too low/i.test(detail)) return { message: "The EVM nonce changed. Refresh QoreX and approve a new transaction.", detail: raw };
  if (/replay.protected|EIP.155\b/i.test(detail)) return { message: "Approve a replay-protected transaction on diana (9800).", detail: raw };
  if (code === 26 || /no (open |active |live )?evm (authori[sz]ation )?window/i.test(detail)) return { message: "Open a scoped EVM window for ShotLog and try again.", detail: raw };
  if (code === 27 || /window.*(exhaust|expir)|not.*allowed target/i.test(detail)) {
    return { message: "Check the window's expiry, remaining budget and allowed target.", detail: raw };
  }
  if (code === 28 || /invalid.*window/i.test(detail)) return { message: "Check the window limits and your post-quantum key registration.", detail: raw };
  if (/fetch failed|network request failed|timed out|HTTP request failed/i.test(detail)) {
    return { message: "Could not reach diana. Try again shortly.", detail: raw };
  }
  return { message: error instanceof BaseError ? error.shortMessage : raw || "The request failed.", detail: raw };
}
