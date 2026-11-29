import { defineChain, getAddress, isAddress, type Address, type Hex } from "viem";

export const COSMOS_CHAIN_ID = "qorechain-diana";
export const EVM_CHAIN_ID = 9800;
export const EVM_RPC = "https://evm-testnet.qore.host";
export const REST = "https://api-testnet.qore.host";
export const EXPLORER = "https://explore.qore.network";
export const FAUCET = "https://dashboard.qorechain.io/faucet";
export const WALLET_GUIDE = "https://docs.qorechain.io/qorex/browser-extension/";
export const FIRST_TRANSACTION = "https://docs.qorechain.io/getting-started/first-transaction/";
export const WINDOW_GUIDE = "https://docs.qorechain.io/developer-guide/evm-window-reference/";

export const diana = defineChain({
  id: EVM_CHAIN_ID,
  name: "QoreChain Diana",
  nativeCurrency: { name: "QoreChain", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
  blockExplorers: { default: { name: "QoreChain Explorer", url: EXPLORER } },
  testnet: true,
});

export type Deployment = { address: Address; block: bigint; transactionHash: Hex };

export function isHash(value: unknown): value is Hex {
  return typeof value === "string" && /^0x[0-9a-fA-F]{64}$/.test(value);
}

export function parseDeployment(value: unknown): Deployment {
  if (!value || typeof value !== "object") throw new Error("The diana deployment file is invalid.");
  const row = value as Record<string, unknown>;
  if (row.chainId !== EVM_CHAIN_ID || row.cosmosChainId !== COSMOS_CHAIN_ID ||
      typeof row.address !== "string" || !isAddress(row.address, { strict: false }) ||
      typeof row.block !== "string" || !/^[1-9]\d*$/.test(row.block) || !isHash(row.transactionHash)) {
    throw new Error("The deployment file needs a valid diana address, block and transaction hash.");
  }
  return { address: getAddress(row.address), block: BigInt(row.block), transactionHash: row.transactionHash };
}
