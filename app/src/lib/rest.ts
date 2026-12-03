import { isAddress, type Address } from "viem";
import { REST } from "./config";

export type WindowStatus = {
  found: boolean; live: boolean; nativeOnly: boolean;
  openedHeight: bigint; expiryHeight: bigint; additionalScopes: boolean;
  remainingBlocks: bigint; remainingTxs: bigint; remainingValue: bigint; targets: Address[];
};

function amount(value: unknown, allowEmpty = false): bigint {
  if (allowEmpty && value === "") return 0n;
  if (typeof value === "string" && /^\d{1,78}$/.test(value)) return BigInt(value);
  throw new Error("The window endpoint returned an invalid limit.");
}

export async function readWindow(qorAddress: string): Promise<WindowStatus> {
  const response = await fetch(`${REST}/qorechain/pqc/v1/evm_window/${encodeURIComponent(qorAddress)}`, {
    signal: AbortSignal.timeout(5500),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("The EVM window endpoint is unavailable.");
  const result: unknown = await response.json();
  if (!result || typeof result !== "object") throw new Error("The window endpoint returned an unreadable record.");
  const row = result as Record<string, unknown>;
  const otherScopes = [row.validators, row.staking_validators, row.ibc_receivers];
  if (typeof row.found !== "boolean" || typeof row.live !== "boolean" || typeof row.native_only !== "boolean" ||
      !Array.isArray(row.allowed_targets) || !row.allowed_targets.every((target): target is Address =>
        typeof target === "string" && isAddress(target, { strict: false })) ||
      !otherScopes.every((scope): scope is string[] => Array.isArray(scope) && scope.every((item) => typeof item === "string"))) {
    throw new Error("The window endpoint returned an unreadable record.");
  }
  return {
    found: row.found, live: row.live, nativeOnly: row.native_only, targets: row.allowed_targets,
    openedHeight: amount(row.opened_height), expiryHeight: amount(row.expiry_height),
    additionalScopes: otherScopes.some((scope) => scope.length > 0),
    remainingBlocks: amount(row.remaining_blocks), remainingTxs: amount(row.remaining_txs),
    remainingValue: amount(row.remaining_value, !row.live),
  };
}

export function isScopedTo(window: WindowStatus, to: Address): boolean {
  return window.found && window.live && !window.nativeOnly && !window.additionalScopes && window.targets.length === 1 &&
    window.targets[0].toLowerCase() === to.toLowerCase();
}

export function requireScopedWindow(window: WindowStatus, to: Address, height: bigint, minimumFeeUqor: bigint) {
  if (!window.found || !window.live) throw new Error("Open a live EVM window scoped to ShotLog using your wallet or operator tools.");
  if (!isScopedTo(window, to)) throw new Error("Open an EVM window that allows only the ShotLog contract address.");
  if (window.openedHeight < 1n || window.openedHeight > height || window.expiryHeight <= height || window.remainingBlocks < 1n) {
    throw new Error("The ShotLog EVM window is expired or its height is unavailable. Verify the window and try again.");
  }
  if (window.remainingTxs < 1n || window.remainingValue < minimumFeeUqor) {
    throw new Error(`The ShotLog EVM window needs one transaction and at least ${minimumFeeUqor} uqor to cover the fee.`);
  }
}
