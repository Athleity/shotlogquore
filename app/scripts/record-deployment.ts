import { randomUUID } from "node:crypto";
import { link, readFile, rename, rm, writeFile } from "node:fs/promises";
import { client, contract } from "../src/lib/chain";
import { COSMOS_CHAIN_ID, EVM_CHAIN_ID, isHash, parseDeployment } from "../src/lib/config";
import { explain } from "../src/lib/errors";

const artifactLocation = new URL("../../out/ShotLog.sol/ShotLog.json", import.meta.url);
const deploymentLocation = new URL("../../deployments/testnet.json", import.meta.url);

async function record() {
  const [, , hash, flag, ...unexpected] = process.argv;
  if (!isHash(hash) || (flag !== undefined && flag !== "--replace") || unexpected.length) {
    throw new Error("Usage: npm --prefix app run record:deployment -- <transaction-hash> [--replace]");
  }
  const artifact = JSON.parse(await readFile(artifactLocation, "utf8"));
  const version: unknown = artifact.metadata?.compiler?.version;
  const runtime: unknown = artifact.deployedBytecode?.object;
  if (typeof version !== "string" || !version.startsWith("0.8.24+") || typeof runtime !== "string" || !/^0x[0-9a-f]+$/i.test(runtime)) {
    throw new Error("Compile ShotLog with Solidity 0.8.24 before recording the deployment.");
  }
  if (await client.getChainId() !== EVM_CHAIN_ID) throw new Error("The RPC endpoint is on the wrong network.");
  const receipt = await client.getTransactionReceipt({ hash });
  if (receipt.status !== "success" || receipt.to !== null || !receipt.contractAddress) {
    throw new Error("Enter a successful contract creation transaction from diana.");
  }
  const row = {
    cosmosChainId: COSMOS_CHAIN_ID, chainId: EVM_CHAIN_ID, address: receipt.contractAddress,
    block: receipt.blockNumber.toString(), transactionHash: receipt.transactionHash,
    compiler: { version, evmVersion: artifact.metadata.settings.evmVersion, optimizer: artifact.metadata.settings.optimizer },
  };
  const deployment = parseDeployment(row);
  const code = await client.getCode({ address: deployment.address });
  if (runtime.toLowerCase() !== code?.toLowerCase()) throw new Error("The deployed bytecode differs from the local Foundry artifact.");
  const chainId = await client.readContract({ ...contract(deployment), functionName: "chainId" });
  if (chainId !== COSMOS_CHAIN_ID) throw new Error("This deployment used the wrong constructor chain ID.");

  const temporary = new URL(`./.testnet-${randomUUID()}.json`, deploymentLocation);
  try {
    await writeFile(temporary, `${JSON.stringify(row, null, 2)}\n`, { flag: "wx" });
    if (flag === "--replace") await rename(temporary, deploymentLocation);
    else await linkTemporary(temporary);
  } finally {
    await rm(temporary, { force: true });
  }
  console.log(`Recorded ${deployment.address} at diana block ${deployment.block}. Rebuild the app to load it.`);
}

async function linkTemporary(temporary: URL) {
  try { await link(temporary, deploymentLocation); }
  catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "EEXIST") {
      throw new Error("A deployment is already recorded. Use --replace to point the app at a redeployment.");
    }
    throw error;
  }
}

record().catch((error: unknown) => { console.error(explain(error).message); process.exitCode = 1; });
