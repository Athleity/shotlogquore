import { decodeFunctionData, encodeAbiParameters, encodeFunctionResult, keccak256, toHex, zeroHash, type Address, type Hex } from "viem";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authorLink, historyPage, type readRun } from "./chain";
import { EVM_RPC, type Deployment } from "./config";
import { shotLogAbi } from "./shotlogAbi";

const author: Address = "0x1111111111111111111111111111111111111111";
const other: Address = "0x3333333333333333333333333333333333333333";
const deployment: Deployment = {
  address: "0x2222222222222222222222222222222222222222", block: 100n, transactionHash: `0x${"aa".repeat(32)}`,
};
const snapshot = 40_000n;
type Run = Awaited<ReturnType<typeof readRun>>;

function mockRun(publisher: Address, id: bigint, prevHead: Hex = zeroHash): Run {
  return {
    author: publisher, blockNumber: 100n + id * 1000n, timestamp: 5000n + id,
    outcome: 0, manifestHash: `0x${"01".repeat(32)}`, resultHash: `0x${"02".repeat(32)}`,
    keyHash: `0x${"03".repeat(32)}`, planHash: zeroHash, prevHead, agrees: 1, disagrees: 2,
  };
}

function fixtureHead(id: bigint, run: Run): Hex {
  return keccak256(encodeAbiParameters(
    [{ type: "uint256" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint8" }, { type: "bytes32" }],
    [id, run.manifestHash, run.resultHash, run.outcome, run.prevHead],
  ));
}

function mockHistory(runs: Run[], authorHead: Hex = zeroHash) {
  const mock = { head: snapshot, unavailableId: undefined as bigint | undefined };
  const originalCount = BigInt(runs.length);
  function respond(method: string, params: unknown[]) {
    if (method === "eth_blockNumber") return toHex(mock.head);
    if (method === "eth_getLogs") throw new Error("The request took too long to respond.");
    if (method !== "eth_call") throw new Error(`Unexpected mock RPC method ${method}`);

    const [call, at] = params as [{ to: Address; data: Hex }, string];
    expect(call.to).toBe(deployment.address);
    expect([toHex(snapshot), toHex(mock.head)]).toContain(at);
    const latest = at === toHex(snapshot) ? originalCount : BigInt(runs.length);
    const decoded = decodeFunctionData({ abi: shotLogAbi, data: call.data });
    switch (decoded.functionName) {
      case "nextRunId":
        return encodeFunctionResult({ abi: shotLogAbi, functionName: "nextRunId", result: latest });
      case "getRun": {
        const [id] = decoded.args;
        if (id === mock.unavailableId) throw new Error("Run storage is unavailable.");
        const result = runs[Number(id - 1n)];
        if (id > latest || !result) throw new Error("No such run.");
        return encodeFunctionResult({ abi: shotLogAbi, functionName: "getRun", result });
      }
      case "headOf":
        expect(decoded.args).toEqual([author]);
        return encodeFunctionResult({ abi: shotLogAbi, functionName: "headOf", result: authorHead });
      default: throw new Error(`Unexpected mock contract read ${decoded.functionName}`);
    }
  }

  vi.stubGlobal("fetch", vi.fn(async (url: string, request: RequestInit) => {
    expect(url.replace(/\/$/, "")).toBe(EVM_RPC);
    const { id, method, params } = JSON.parse(String(request.body));
    try {
      return Response.json({ jsonrpc: "2.0", id, result: respond(method, params) });
    } catch (error) {
      return Response.json({ jsonrpc: "2.0", id, error: { code: -32000, message: String(error) } });
    }
  }));
  return mock;
}

afterEach(() => vi.unstubAllGlobals());

describe("run history when Diana's log queries time out", () => {
  it("continues after an empty author page and reads earlier runs at the original snapshot", async () => {
    const runs = Array.from({ length: 21 }, (_, index) => mockRun(index === 1 || index === 3 ? author : other, BigInt(index + 1)));
    const mock = mockHistory(runs);
    const first = await historyPage(deployment, undefined, author);
    expect(first.rows).toEqual([]);
    expect(first.next).toMatchObject({ before: 7n, snapshot });

    mock.head++;
    runs.push({ ...mockRun(author, 22n), blockNumber: mock.head });
    expect(await historyPage(deployment, first.next!, author)).toMatchObject({
      rows: [{ id: 4n, author, agrees: 1, disagrees: 2 }, { id: 2n, author, agrees: 1, disagrees: 2 }], next: null,
    });
    expect(first.cursor).toEqual({ before: 22n, snapshot });
    expect(await historyPage(deployment, first.cursor, author)).toMatchObject(first);
    expect((await historyPage(deployment, undefined, author)).rows.map(({ id }) => id)).toEqual([22n]);
  });

  it("does not show an empty page when a run read fails", async () => {
    const mock = mockHistory([mockRun(author, 1n), mockRun(other, 2n)]);
    mock.unavailableId = 2n;
    await expect(historyPage(deployment, undefined, author)).rejects.toThrow("Run storage is unavailable");
  });

  it("finds the previous authored run across pages and checks the latest author head", async () => {
    const first = mockRun(author, 1n);
    const last = mockRun(author, 17n, fixtureHead(1n, first));
    const between = Array.from({ length: 15 }, (_, index) => mockRun(other, BigInt(index + 2)));
    mockHistory([first, ...between, last], fixtureHead(17n, last));

    await expect(authorLink(deployment, 17n, author, new AbortController().signal)).resolves.toEqual({
      previous: 1n, verified: true,
    });
  });

  it("rejects discontinuous provenance even when the final run hashes to the recorded head", async () => {
    const first = mockRun(author, 1n);
    const last = mockRun(author, 2n);
    mockHistory([first, last], fixtureHead(2n, last));

    await expect(authorLink(deployment, 2n, author, new AbortController().signal)).resolves.toEqual({
      previous: 1n, verified: false,
    });
  });
});
