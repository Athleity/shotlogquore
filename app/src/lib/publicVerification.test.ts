import { mldsa } from "@qorechain/pqc";
import {
  decodeFunctionData, encodeAbiParameters, encodeEventTopics, encodeFunctionData, encodeFunctionResult,
  keccak256, toHex, zeroHash, type Address, type Hex,
} from "viem";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { EVM_RPC, type Deployment } from "./config";
import { pqcAbi } from "./chain";
import { verifyPublicRun, type PublicRunRecord } from "./publicVerification";
import { shotLogAbi } from "./shotlogAbi";

const author: Address = "0x1111111111111111111111111111111111111111";
const other: Address = "0x3333333333333333333333333333333333333333";
const deployment: Deployment = {
  address: "0x2222222222222222222222222222222222222222",
  transactionHash: `0x${"ad".repeat(32)}`,
  block: 90n,
};
const blockNumber = 120n;
const timestamp = 250n;
const blockHash: Hex = `0x${"cc".repeat(32)}`;
const parentHash: Hex = `0x${"bb".repeat(32)}`;
const manifestHash: Hex = `0x${"01".repeat(32)}`;
const resultHash: Hex = `0x${"02".repeat(32)}`;
const planHash: Hex = `0x${"03".repeat(32)}`;
const transactionHash: Hex = `0x${"ff".repeat(32)}`;
const planTransaction: Hex = `0x${"11".repeat(32)}`;
const attestTransaction: Hex = `0x${"22".repeat(32)}`;
const priorSubmissionTransaction: Hex = `0x${"33".repeat(32)}`;
const laterTransaction: Hex = `0x${"44".repeat(32)}`;
const initialNonce = 4n;
let publicKey: Hex;
let keyHash: Hex;
let signature: Hex;
let laterSignature: Hex;

function submissionHead(id: bigint, prevHead: Hex) {
  return keccak256(encodeAbiParameters(
    [{ type: "uint256" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint8" }, { type: "bytes32" }],
    [id, manifestHash, resultHash, 0, prevHead],
  ));
}

const priorSubmissionHead = submissionHead(2n, zeroHash);
function expectedFixtureMessage(nonce: bigint, prevHead: Hex) {
  return `qorechain-msg-v1|qorechain-diana|shotlog-v1|submit|${deployment.address}|${author}|${nonce}|${manifestHash}|${resultHash}|0|${planHash}|${prevHead}`;
}

beforeAll(() => {
  const mockKey = mldsa.keygen(new Uint8Array(32));
  publicKey = toHex(mockKey.publicKey);
  keyHash = keccak256(publicKey);
  signature = toHex(mldsa.sign(mockKey.secretKey, new TextEncoder().encode(expectedFixtureMessage(4n, zeroHash))));
  laterSignature = toHex(mldsa.sign(mockKey.secretKey, new TextEncoder().encode(expectedFixtureMessage(7n, priorSubmissionHead))));
});

afterEach(() => vi.unstubAllGlobals());

function rpcLog(hash: Hex, index: number, topics: ReturnType<typeof encodeEventTopics>, data: Hex) {
  return {
    address: deployment.address, blockHash, blockNumber: toHex(blockNumber), transactionHash: hash,
    transactionIndex: toHex(index), logIndex: toHex(index), removed: false, topics, data,
  };
}

function submissionLog(id: bigint, prevHead: Hex, hash: Hex, index: number, emittedKeyHash = keyHash) {
  return rpcLog(hash, index, encodeEventTopics({ abi: shotLogAbi, eventName: "RunSubmitted", args: { runId: id, author } }),
    encodeAbiParameters([
      { type: "uint8" }, { type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" },
      { type: "bytes32" }, { type: "bytes32" }, { type: "bytes32" },
    ], [0, manifestHash, resultHash, planHash, prevHead, submissionHead(id, prevHead), emittedKeyHash]));
}

function planLog(hash: Hex, index: number) {
  return rpcLog(hash, index, encodeEventTopics({ abi: shotLogAbi, eventName: "PlanCommitted", args: { planHash: hash, author } }),
    encodeAbiParameters([{ type: "bytes32" }], [keyHash]));
}

function attestationLog() {
  return rpcLog(attestTransaction, 1, encodeEventTopics({
    abi: shotLogAbi, eventName: "Attested", args: { runId: 1n, attester: author },
  }), encodeAbiParameters([{ type: "bool" }, { type: "bytes32" }, { type: "bytes32" }], [true, resultHash, keyHash]));
}

function calldata(signed = signature, submittedPlan = planHash) {
  return encodeFunctionData({
    abi: shotLogAbi, functionName: "submitRun", args: [manifestHash, resultHash, 0, submittedPlan, signed],
  });
}

function dianaMock(sameBlock = false) {
  const id = sameBlock ? 3n : 1n;
  const prevHead = sameBlock ? priorSubmissionHead : zeroHash;
  const transactionIndex = sameBlock ? 3 : 0;
  const run = {
    author, blockNumber, timestamp, outcome: 0, manifestHash, resultHash, planHash, prevHead, keyHash, agrees: 0, disagrees: 0,
  };
  const submit = submissionLog(id, prevHead, transactionHash, transactionIndex);
  const transactions = sameBlock
    ? [planTransaction, attestTransaction, priorSubmissionTransaction, transactionHash, laterTransaction]
    : [transactionHash];
  const transaction = {
    hash: transactionHash, blockHash, blockNumber: toHex(blockNumber), transactionIndex: toHex(transactionIndex),
    from: author, to: deployment.address, input: calldata(sameBlock ? laterSignature : signature), value: "0x0",
    type: "0x2", chainId: "0x2648", nonce: "0xa", gas: "0xf4240", gasPrice: "0x1",
    maxFeePerGas: "0x2", maxPriorityFeePerGas: "0x1", accessList: [], v: "0x0", r: zeroHash, s: zeroHash,
  };
  const receipt = {
    transactionHash, blockHash, blockNumber: toHex(blockNumber), transactionIndex: toHex(transactionIndex),
    from: author, to: deployment.address, status: "0x1", logs: [submit], gasUsed: "0x10", cumulativeGasUsed: "0x10",
    logsBloom: `0x${"00".repeat(256)}`, effectiveGasPrice: "0x1", type: "0x2", contractAddress: null,
  };
  const deploymentReceipt = { ...receipt, transactionHash: deployment.transactionHash, to: null,
    contractAddress: deployment.address, blockNumber: toHex(deployment.block), logs: [] };
  const block = {
    hash: blockHash, parentHash, number: toHex(blockNumber), timestamp: toHex(timestamp), transactions,
    gasLimit: "0x1000000", gasUsed: "0x10", miner: other, extraData: "0x", logsBloom: receipt.logsBloom,
    receiptsRoot: zeroHash, stateRoot: zeroHash, transactionsRoot: zeroHash, sha3Uncles: zeroHash, uncles: [],
  };
  const data = {
    chainId: "0x2648" as Hex, transaction, receipt, deploymentReceipt, block, archivedRun: { ...run },
    logs: sameBlock ? [
      planLog(laterTransaction, 4), submit, planLog(planTransaction, 0),
      submissionLog(2n, zeroHash, priorSubmissionTransaction, 2), attestationLog(),
    ] : [submit],
    endNonce: sameBlock ? 9n : 5n,
    keyBefore: { registered: true, algorithm: 1, proven: true, pubkey: publicKey },
    keyAfter: { registered: true, algorithm: 1, proven: true, pubkey: publicKey },
    archivedState: true,
  };
  const record: PublicRunRecord = { id, run, transactionHash };

  function read({ method, params }: { method: string; params: unknown[] }): unknown {
    switch (method) {
      case "eth_chainId": return data.chainId;
      case "eth_getTransactionByHash": return params[0] === transactionHash ? data.transaction : null;
      case "eth_getTransactionReceipt":
        if (params[0] === deployment.transactionHash) return data.deploymentReceipt;
        return params[0] === transactionHash ? data.receipt : null;
      case "eth_getBlockByNumber": return params[0] === toHex(blockNumber) ? data.block : null;
      case "eth_getLogs": {
        const [filter] = params as [{ blockHash?: Hex }];
        if (!filter.blockHash) {
          expect(filter).toMatchObject({ address: deployment.address, fromBlock: toHex(blockNumber), toBlock: toHex(blockNumber) });
          return [submit];
        }
        expect(filter).toMatchObject({ address: deployment.address, blockHash });
        return data.logs;
      }
      case "eth_call": {
        const [call, at] = params as [{ to: Hex; data: Hex }, { blockHash: Hex; requireCanonical: boolean }];
        expect(at.requireCanonical).toBe(true);
        expect([parentHash, blockHash]).toContain(at.blockHash);
        if (!data.archivedState) throw new Error("Historical state is unavailable");
        const before = at.blockHash === parentHash;
        if (call.to !== deployment.address) {
          const key = before ? data.keyBefore : data.keyAfter;
          const decoded = decodeFunctionData({ abi: pqcAbi, data: call.data });
          expect(decoded.functionName).toBe("pqcKeyStatus");
          expect(decoded.args).toEqual([author]);
          return encodeFunctionResult({
            abi: pqcAbi, functionName: "pqcKeyStatus", result: [key.registered, key.algorithm, key.pubkey, key.proven],
          });
        }
        const { functionName } = decodeFunctionData({ abi: shotLogAbi, data: call.data });
        switch (functionName) {
          case "getRun":
            expect(before).toBe(false);
            return encodeFunctionResult({ abi: shotLogAbi, functionName, result: data.archivedRun });
          case "nonces": return encodeFunctionResult({ abi: shotLogAbi, functionName, result: before ? initialNonce : data.endNonce });
          case "headOf": return encodeFunctionResult({ abi: shotLogAbi, functionName, result: before ? zeroHash : submissionHead(id, prevHead) });
          case "expectedSubmitMessage":
            expect(before).toBe(true);
            return encodeFunctionResult({ abi: shotLogAbi, functionName, result: toHex(expectedFixtureMessage(initialNonce, zeroHash)) });
          default: throw new Error(`Unexpected mock contract read ${functionName}`);
        }
      }
      default: throw new Error(`Unexpected mock RPC method ${method}`);
    }
  }

  vi.stubGlobal("fetch", vi.fn(async (url: string, request: RequestInit) => {
    expect(url.replace(/\/$/, "")).toBe(EVM_RPC);
    const body = JSON.parse(String(request.body));
    try {
      return Response.json({ jsonrpc: "2.0", id: body.id, result: read(body) });
    } catch (error) {
      return Response.json({ jsonrpc: "2.0", id: body.id, error: { code: -32000, message: String(error) } });
    }
  }));
  return { data, record };
}

describe("public run verification", () => {
  it("rebuilds and verifies a run from the successful receipt and historical state", async () => {
    const { record } = dianaMock();
    await expect(verifyPublicRun(deployment, record)).resolves.toMatchObject({
      status: "verified",
      evidence: { ledgerMatched: true, transactionHash, signing: { nonce: 4n, message: expectedFixtureMessage(4n, zeroHash) } },
    });
  });

  it("uses only earlier actions for the signing nonce and carries forward an earlier submission head", async () => {
    const { record } = dianaMock(true);
    await expect(verifyPublicRun(deployment, record)).resolves.toMatchObject({
      status: "verified",
      evidence: { signing: { nonce: 7n, message: expectedFixtureMessage(7n, priorSubmissionHead) } },
    });
  });

  it("recovers the submission transaction when a run ID was resolved without its event hash", async () => {
    const { record } = dianaMock();
    await expect(verifyPublicRun(deployment, { ...record, transactionHash: null })).resolves.toMatchObject({
      status: "verified", evidence: { transactionHash },
    });
  });

  it.each([
    ["a reverted receipt", (data: ReturnType<typeof dianaMock>["data"]) => { data.receipt.status = "0x0"; }],
    ["another deployment", (data: ReturnType<typeof dianaMock>["data"]) => { data.transaction.to = other; }],
    ["another author", (data: ReturnType<typeof dianaMock>["data"]) => { data.transaction.from = other; }],
    ["a different plan in calldata", (data: ReturnType<typeof dianaMock>["data"]) => { data.transaction.input = calldata(signature, zeroHash); }],
    ["a different key fingerprint in the receipt event", (data: ReturnType<typeof dianaMock>["data"]) => {
      data.receipt.logs = [submissionLog(1n, zeroHash, transactionHash, 0, zeroHash)];
    }],
    ["a modified ML-DSA signature", (data: ReturnType<typeof dianaMock>["data"]) => {
      data.transaction.input = calldata(`${signature.slice(0, -2)}${signature.endsWith("00") ? "01" : "00"}` as Hex);
    }],
  ])("reports a mismatch for %s", (_label, change) => {
    const { data, record } = dianaMock();
    change(data);
    return expect(verifyPublicRun(deployment, record)).resolves.toMatchObject({ status: "mismatch" });
  });

  it.each([
    ["an unreported earlier attestation", (data: ReturnType<typeof dianaMock>["data"]) => {
      data.logs = data.logs.filter((log) => log.transactionHash !== attestTransaction);
    }],
    ["an unresolved same-block position", (data: ReturnType<typeof dianaMock>["data"]) => {
      data.logs = data.logs.map((log) => log.transactionHash === planTransaction ? { ...log, transactionIndex: "0x1" } : log);
    }],
    ["an unavailable archive", (data: ReturnType<typeof dianaMock>["data"]) => { data.archivedState = false; }],
    ["an inconsistent archived record", (data: ReturnType<typeof dianaMock>["data"]) => { data.archivedRun.outcome = 1; }],
    ["an unregistered historical key", (data: ReturnType<typeof dianaMock>["data"]) => { data.keyBefore.registered = false; }],
    ["a different key algorithm", (data: ReturnType<typeof dianaMock>["data"]) => { data.keyBefore.algorithm = 2; }],
    ["loss of possession proof between blocks", (data: ReturnType<typeof dianaMock>["data"]) => { data.keyAfter.proven = false; }],
    ["a different historical registered key hash", (data: ReturnType<typeof dianaMock>["data"]) => { data.keyBefore.pubkey = data.keyAfter.pubkey = `0x${"42".repeat(2592)}`; }],
  ])("retains receipt evidence but leaves verification unavailable for %s", (_label, change) => {
    const { data, record } = dianaMock(true);
    change(data);
    return expect(verifyPublicRun(deployment, record)).resolves.toMatchObject({
      status: "unavailable", evidence: { ledgerMatched: true, transactionHash },
    });
  });
});
