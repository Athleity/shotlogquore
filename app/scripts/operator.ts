import { fetchEvmWindow } from "@qorechain/sdk";
import { toEvmAddress, toQorAddress } from "@qorechain/evm/window";
import { readFile } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createWalletClient, getAddress, http, isAddress, zeroHash, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { client, confirmAction, pqcAbi, validRunLocator, VERIFY } from "../src/lib/chain";
import { diana, EVM_RPC, isHash, parseDeployment, REST, type Deployment } from "../src/lib/config";
import { explain } from "../src/lib/errors";
import type { Action } from "../src/lib/message";
import { extractSignature } from "../src/lib/qorex";
import { encodeAction, estimateAction, freshCalldata, prepareAction, verifySignature } from "../src/lib/write";

const root = fileURLToPath(new URL("../../", import.meta.url));
const usage = `ShotLog operator commands
  window <qor1 or 0x address>
  prepare <qor1 or 0x address> <action.json>
  verify <qor1 or 0x address> <action.json> <signature-file>
  send <AUTHOR_KEY | ATTESTER_KEY | ATTESTER_2_KEY> <action.json> <signature-file>`;
const keyNames = ["AUTHOR_KEY", "ATTESTER_KEY", "ATTESTER_2_KEY"];

function accountAddress(text: string): Address {
  const address = text.startsWith("qor1") ? toEvmAddress(text) : text;
  if (!isAddress(address, { strict: false })) throw new Error("Enter a valid qor1 or 0x account address.");
  return getAddress(address);
}

function loadOperatorAccount(keyName: string) {
  if (!keyNames.includes(keyName)) throw new Error("Choose AUTHOR_KEY, ATTESTER_KEY or ATTESTER_2_KEY for the diana signer.");
  if (!process.env[keyName]) {
    try { loadEnvFile(resolve(root, ".env")); }
    catch { throw new Error("Set the named testnet account in the local environment."); }
  }
  const key = process.env[keyName];
  if (!isHash(key)) throw new Error("Set the named testnet account in the local environment.");
  try { return privateKeyToAccount(key); }
  catch { throw new Error("The named testnet account could not be loaded."); }
}

function hashField(value: unknown, field: string): Hex {
  if (!isHash(value)) throw new Error(`Enter a 32-byte hexadecimal ${field} in the action file.`);
  return value;
}

async function readAction(path: string): Promise<Action> {
  const text = await readFile(resolve(root, path), "utf8");
  let value: unknown;
  try { value = JSON.parse(text); }
  catch { throw new Error("Choose a valid ShotLog action JSON file."); }
  if (!value || typeof value !== "object" || !("kind" in value)) throw new Error("Choose a ShotLog action JSON file.");
  const row = value as Record<string, unknown>;
  switch (row.kind) {
    case "plan": return { kind: "plan", planHash: hashField(row.planHash, "planHash") };
    case "submit": {
      if (row.outcome !== 0 && row.outcome !== 1 && row.outcome !== 2) throw new Error("Set outcome to 0, 1 or 2.");
      return { kind: "submit", outcome: row.outcome, manifestHash: hashField(row.manifestHash, "manifestHash"),
        resultHash: hashField(row.resultHash ?? zeroHash, "resultHash"), planHash: hashField(row.planHash ?? zeroHash, "planHash") };
    }
    case "attest": {
      if (typeof row.runId !== "string" || isHash(row.runId) || !validRunLocator(row.runId) || typeof row.agrees !== "boolean") {
        throw new Error("Set runId to a positive decimal string and agrees to true or false.");
      }
      return { kind: "attest", runId: BigInt(row.runId), agrees: row.agrees, replicaResultHash: hashField(row.replicaResultHash, "replicaResultHash") };
    }
    default: throw new Error("Choose plan, submit or attest as the action kind.");
  }
}

async function readSignature(path: string): Promise<Hex> {
  const value = (await readFile(resolve(root, path), "utf8")).trim();
  if (/^0x[0-9a-fA-F]{9254}$/.test(value)) return value as Hex;
  let envelope: unknown;
  try { envelope = JSON.parse(value); }
  catch { throw new Error("Choose a QoreSign message envelope or an ML-DSA-87 signature in hexadecimal."); }
  return extractSignature(envelope);
}

function windowStatus(address: Address) {
  return fetchEvmWindow({ rest: REST, address: toQorAddress(address), fetch: (url) => fetch(url, { signal: AbortSignal.timeout(5500) }) });
}

async function send(deployment: Deployment, account: ReturnType<typeof privateKeyToAccount>, action: Action, signature: Hex) {
  const data = await verifiedCalldata(deployment, action, account.address, signature);
  const [fees, window] = await Promise.all([estimateAction(deployment, account.address, data), windowStatus(account.address)]);
  if (!window.live || window.nativeOnly || window.allowedTargets.length !== 1 ||
      window.allowedTargets[0].toLowerCase() !== deployment.address.toLowerCase() ||
      window.remainingBlocks < 1n || window.remainingTxs < 1n || window.remainingValue < fees.feeUqor) {
    throw new Error(`Open a live window scoped to ${deployment.address} with at least one transaction and ${fees.feeUqor} uqor remaining.`);
  }
  const nonce = await client.getTransactionCount({ address: account.address, blockTag: "pending" });
  const walletClient = createWalletClient({ account, chain: diana, transport: http(EVM_RPC, { retryCount: 0, timeout: 8500 }) });
  const hash = await walletClient.sendTransaction({ to: deployment.address, data, value: 0n, nonce,
    gas: fees.gas, maxFeePerGas: fees.maxFeePerGas, maxPriorityFeePerGas: fees.maxPriorityFeePerGas });
  console.log(`Sent ${hash}`);
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 45000 });
  console.log(`Receipt ${receipt.transactionHash} ${receipt.status} at diana block ${receipt.blockNumber}. Gas used ${receipt.gasUsed}.`);
  const result = confirmAction(deployment, action, account.address, receipt.logs);
  if (receipt.status !== "success" || !result.confirmed) throw new Error("The receipt does not contain the requested ShotLog action.");
  if (result.runId !== undefined) console.log(`Run ID ${result.runId}.`);
}

async function verifiedCalldata(deployment: Deployment, action: Action, account: Address, signature: Hex) {
  const prepared = await prepareAction(deployment, action, account);
  await verifySignature(prepared, signature);
  return encodeAction(action, signature);
}

async function main() {
  const [command, identity, actionFile, signatureFile, ...extra] = process.argv.slice(2);
  if (command === "--help" || command === undefined) { console.log(usage); return; }
  if (!identity || extra.length) throw new Error(usage);
  if (command === "window" && !actionFile) {
    const window = await windowStatus(accountAddress(identity));
    console.log(JSON.stringify(window, (_, value: unknown) => typeof value === "bigint" ? value.toString() : value, 2));
    return;
  }
  if (!actionFile || !["prepare", "verify", "send"].includes(command) || (command === "prepare") === Boolean(signatureFile)) {
    throw new Error(usage);
  }
  const deployment = parseDeployment(JSON.parse(await readFile(resolve(root, "deployments/testnet.json"), "utf8")));
  const action = await readAction(actionFile);
  if (command === "send") {
    await send(deployment, loadOperatorAccount(identity), action, await readSignature(signatureFile));
    return;
  }
  const address = accountAddress(identity);
  const prepared = await prepareAction(deployment, action, address);
  if (command === "prepare") {
    console.log(JSON.stringify({ account: address, qorAddress: toQorAddress(address), nonce: prepared.nonce.toString(),
      walletData: prepared.data, verifierBytes: prepared.message }, null, 2));
    return;
  }
  const signature = await readSignature(signatureFile);
  await verifySignature(prepared, signature);
  const valid = await client.readContract({ address: VERIFY, abi: pqcAbi, functionName: "pqcVerify",
    args: [prepared.pubkey, signature, prepared.message] });
  if (!valid) throw new Error("The diana precompile rejected the signature.");
  const data = await freshCalldata(deployment, action, address, prepared, signature);
  const fees = await estimateAction(deployment, address, data);
  console.log(`Signature verified locally and by diana. Estimated gas ${fees.gas}. Maximum fee ${fees.feeUqor} uqor.`);
}

main().catch((error: unknown) => { console.error(explain(error).message); process.exitCode = 1; });
