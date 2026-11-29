import { encodeFunctionData, hexToBytes, size, toHex, type Address, type Hex } from "viem";
import { client, contract, keyStatus } from "./chain";
import { EVM_CHAIN_ID, isHash, type Deployment } from "./config";
import { expectedMessage, signingData, type Action } from "./message";
import { checkWallet, type Wallet } from "./qorex";
import { isScopedTo, readWindow } from "./rest";
import { shotLogAbi } from "./shotlogAbi";

export type Prepared = { data: string; message: Hex; pubkey: Hex; nonce: bigint };

function readExpected(deployment: Deployment, action: Action, account: Address, blockNumber: bigint) {
  const request = { ...contract(deployment), blockNumber };
  switch (action.kind) {
    case "plan": return client.readContract({ ...request, functionName: "expectedPlanMessage", args: [account, action.planHash] });
    case "submit": return client.readContract({ ...request, functionName: "expectedSubmitMessage",
      args: [account, action.manifestHash, action.resultHash, action.outcome, action.planHash] });
    case "attest": return client.readContract({ ...request, functionName: "expectedAttestMessage",
      args: [account, action.runId, action.agrees, action.replicaResultHash] });
  }
}

export async function prepareAction(deployment: Deployment, action: Action, account: Address): Promise<Prepared> {
  if (await client.getChainId() !== EVM_CHAIN_ID) throw new Error("The RPC endpoint is on the wrong network.");
  const blockNumber = await client.getBlockNumber({ cacheTime: 0 });
  const base = { ...contract(deployment), args: [account] as const, blockNumber };
  const [key, nonce, head, advertised] = await Promise.all([
    keyStatus(account, blockNumber),
    client.readContract({ ...base, functionName: "nonces" }),
    client.readContract({ ...base, functionName: "headOf" }),
    readExpected(deployment, action, account, blockNumber),
  ]);
  if (!key.registered) throw new Error("NotRegistered");
  if (key.algorithm !== 1) throw new Error("WrongAlgorithm");
  if (!key.proven) throw new Error("PossessionNotProven");
  if (size(key.pubkey) !== 2592) throw new Error("The registered ML-DSA-87 key has an unexpected length.");
  const data = signingData(action, deployment.address, account, nonce, head);
  const message = expectedMessage(data);
  if (message !== advertised) throw new Error("The planned message differs from the deployed contract's expected bytes.");
  return { data, message, pubkey: key.pubkey, nonce };
}

export async function verifySignature(prepared: Prepared, signature: Hex) {
  const { mldsa } = await import("@qorechain/pqc");
  if (size(signature) !== 4627 || !mldsa.verify(hexToBytes(prepared.pubkey), hexToBytes(prepared.message), hexToBytes(signature))) {
    throw new Error("BadSignature");
  }
}

export function encodeAction(action: Action, signature: Hex): Hex {
  switch (action.kind) {
    case "plan": return encodeFunctionData({ abi: shotLogAbi, functionName: "commitPlan", args: [action.planHash, signature] });
    case "submit": return encodeFunctionData({ abi: shotLogAbi, functionName: "submitRun",
      args: [action.manifestHash, action.resultHash, action.outcome, action.planHash, signature] });
    case "attest": return encodeFunctionData({ abi: shotLogAbi, functionName: "attest",
      args: [action.runId, action.agrees, action.replicaResultHash, signature] });
  }
}

export async function freshCalldata(deployment: Deployment, action: Action, signer: Address, prepared: Prepared, signature: Hex) {
  const current = await prepareAction(deployment, action, signer);
  if (prepared.message !== current.message || prepared.pubkey !== current.pubkey) {
    throw new Error("The account's signing state changed. Prepare and sign the action again.");
  }
  await verifySignature(current, signature);
  return encodeAction(action, signature);
}

export async function estimateAction(deployment: Deployment, account: Address, data: Hex) {
  const [gas, fees] = await Promise.all([
    client.estimateGas({ account, to: deployment.address, data, value: 0n }),
    client.estimateFeesPerGas(),
  ]);
  const feeUqor = (gas * fees.maxFeePerGas + 999_999_999_999n) / 1_000_000_000_000n;
  return { gas, ...fees, feeUqor };
}

export async function sendWithQorex(deployment: Deployment, action: Action, wallet: Wallet, prepared: Prepared, signature: Hex) {
  await checkWallet(wallet);
  const data = await freshCalldata(deployment, action, wallet.address, prepared, signature);
  const [fees, window] = await Promise.all([
    estimateAction(deployment, wallet.address, data),
    readWindow(wallet.qorAddress).catch(() => null),
  ]);
  if (window?.live) {
    if (!isScopedTo(window, deployment.address)) throw new Error("Replace the live window with one scoped to ShotLog.");
    if (window.remainingTxs < 1n || window.remainingBlocks < 1n || window.remainingValue < fees.feeUqor) {
      throw new Error("The scoped window has insufficient budget for the maximum fee. Open a new window.");
    }
  }
  await checkWallet(wallet);
  // Let QoreX pick the EVM nonce after any wallet-managed window is confirmed.
  const hash = await wallet.evm.request({ method: "eth_sendTransaction", params: [{
    from: wallet.address, to: deployment.address, value: "0x0", data, gas: toHex(fees.gas),
    maxFeePerGas: toHex(fees.maxFeePerGas), maxPriorityFeePerGas: toHex(fees.maxPriorityFeePerGas),
  }] });
  if (!isHash(hash)) throw new Error("QoreX returned an unreadable transaction hash. Check QoreX before trying again.");
  return hash;
}
