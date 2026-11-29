import { isAddress, type Address } from "viem";
import { REST } from "./config";

export type WindowStatus = {
  found: boolean; live: boolean; nativeOnly: boolean;
  remainingBlocks: bigint; remainingTxs: bigint; remainingValue: bigint; targets: Address[];
};

function amount(value: unknown): bigint {
  if (value === "") return 0n;
  if (typeof value === "string" && /^\d+$/.test(value)) return BigInt(value);
  throw new Error("The window endpoint returned an invalid limit.");
}

export async function readWindow(qorAddress: string): Promise<WindowStatus> {
  const response = await fetch(`${REST}/qorechain/pqc/v1/evm_window/${encodeURIComponent(qorAddress)}`, {
    signal: AbortSignal.timeout(5500),
  });
  if (!response.ok) throw new Error("The EVM window endpoint is unavailable.");
  const result: unknown = await response.json();
  if (!result || typeof result !== "object") throw new Error("The window endpoint returned an unreadable record.");
  const row = result as Record<string, unknown>;
  if (typeof row.found !== "boolean" || typeof row.live !== "boolean" || typeof row.native_only !== "boolean" ||
      !Array.isArray(row.allowed_targets) || !row.allowed_targets.every((target): target is Address =>
        typeof target === "string" && isAddress(target, { strict: false }))) {
    throw new Error("The window endpoint returned an unreadable record.");
  }
  return {
    found: row.found, live: row.live, nativeOnly: row.native_only, targets: row.allowed_targets,
    remainingBlocks: amount(row.remaining_blocks), remainingTxs: amount(row.remaining_txs),
    remainingValue: amount(row.remaining_value),
  };
}

export function isScopedTo(window: WindowStatus, to: Address): boolean {
  return window.live && !window.nativeOnly && window.targets.length === 1 &&
    window.targets[0].toLowerCase() === to.toLowerCase();
}
