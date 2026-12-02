import { encodeFunctionData, hexToBytes, size, toHex, type Address, type Hex } from "viem";
import { client, contract, keyStatus } from "./chain";
import { EVM_CHAIN_ID, isHash, type Deployment } from "./config";
import { expectedMessage, signingData, type Action } from "./message";
import { checkWallet, type Wallet } from "./qorex";
import { readWindow, requireScopedWindow, type WindowStatus } from "./rest";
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
  if (gas <= 0n || fees.maxFeePerGas <= 0n || fees.maxPriorityFeePerGas < 0n || fees.maxPriorityFeePerGas > fees.maxFeePerGas) {
    throw new Error("Diana did not return a valid gas limit and fee cap.");
  }
  const feeUqor = (gas * fees.maxFeePerGas + 999_999_999_999n) / 1_000_000_000_000n;
  return { gas, ...fees, feeUqor };
}

export type QorexAuthorization = { window: WindowStatus; evmNonce: number };

export async function readPendingNonce(account: Address) {
  const quantity = await client.request({ method: "eth_getTransactionCount", params: [account, "pending"] });
  if (typeof quantity !== "string" || !/^0x(?:0|[1-9a-f][0-9a-f]{0,13})$/i.test(quantity)) {
    throw new Error("Diana returned an invalid EVM nonce.");
  }
  const nonce = Number(BigInt(quantity));
  if (!Number.isSafeInteger(nonce)) throw new Error("Diana returned an invalid EVM nonce.");
  return nonce;
}

export async function readQorexAuthorization(deployment: Deployment, wallet: Wallet, minimumFeeUqor = 1n): Promise<QorexAuthorization> {
  const [window, height] = await Promise.all([
    readWindow(wallet.qorAddress).catch(() => {
      throw new Error("Cannot confirm the EVM window on Diana. Check the window status and try again.");
    }),
    client.getBlockNumber({ cacheTime: 0 }),
  ]);
  requireScopedWindow(window, deployment.address, height, minimumFeeUqor);
  const evmNonce = await readPendingNonce(wallet.address);
  await checkWallet(wallet);
  return { window, evmNonce };
}

export function requireSameAuthorization(review: QorexAuthorization, current: QorexAuthorization) {
  if (review.evmNonce !== current.evmNonce || review.window.openedHeight !== current.window.openedHeight ||
      review.window.expiryHeight !== current.window.expiryHeight) {
    throw new Error("The EVM nonce or window changed. Review the current authorization before approving again.");
  }
}

export type QorexSendReview = QorexAuthorization & {
  from: Address; to: Address; data: Hex; fees: Awaited<ReturnType<typeof estimateAction>>;
};

export function matchesQorexReview(transaction: Awaited<ReturnType<typeof client.getTransaction>>, review: QorexSendReview) {
  return transaction.chainId === EVM_CHAIN_ID && transaction.from.toLowerCase() === review.from.toLowerCase() &&
    transaction.to?.toLowerCase() === review.to.toLowerCase() && transaction.input.toLowerCase() === review.data.toLowerCase() &&
    transaction.value === 0n && transaction.nonce === review.evmNonce && transaction.gas === review.fees.gas &&
    transaction.maxFeePerGas === review.fees.maxFeePerGas && transaction.maxPriorityFeePerGas === review.fees.maxPriorityFeePerGas;
}

export class QorexSendUncertain extends Error {
  constructor() { super("QoreX did not confirm whether it sent the transaction. Check QoreX activity before preparing another attempt."); }
}

export async function prepareQorexSend(deployment: Deployment, action: Action, wallet: Wallet, prepared: Prepared, signature: Hex): Promise<QorexSendReview> {
  await checkWallet(wallet);
  const data = await freshCalldata(deployment, action, wallet.address, prepared, signature);
  const fees = await estimateAction(deployment, wallet.address, data);
  const authorization = await readQorexAuthorization(deployment, wallet, fees.feeUqor);
  return { ...authorization, from: wallet.address, to: deployment.address, data, fees };
}

export async function sendWithQorex(deployment: Deployment, action: Action, wallet: Wallet, prepared: Prepared, signature: Hex, review: QorexSendReview) {
  const { fees } = review;
  const data = await freshCalldata(deployment, action, wallet.address, prepared, signature);
  if (wallet.address !== review.from || deployment.address !== review.to || data !== review.data) {
    throw new Error("The transaction changed. Review it again before sending.");
  }
  const current = await readQorexAuthorization(deployment, wallet, fees.feeUqor);
  requireSameAuthorization(review, current);
  let hash: unknown;
  try {
    hash = await wallet.evm.request({ method: "eth_sendTransaction", params: [{
      chainId: toHex(EVM_CHAIN_ID), from: wallet.address, to: deployment.address, value: "0x0", nonce: toHex(current.evmNonce),
      data, gas: toHex(fees.gas),
      maxFeePerGas: toHex(fees.maxFeePerGas), maxPriorityFeePerGas: toHex(fees.maxPriorityFeePerGas),
    }] });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && Number(error.code) === 4001) throw error;
    throw new QorexSendUncertain();
  }
  if (!isHash(hash)) throw new QorexSendUncertain();
  return hash;
}
