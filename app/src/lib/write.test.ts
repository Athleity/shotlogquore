import { toQorAddress } from "@qorechain/evm/window";
import { zeroHash, type Hex } from "viem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Deployment } from "./config";
import { expectedMessage, signingData, type Action } from "./message";
import type { Wallet } from "./qorex";
import { prepareAction, prepareQorexSend, sendWithQorex } from "./write";

const chainMock = vi.hoisted(() => ({
  getChainId: vi.fn(), getBlockNumber: vi.fn(), request: vi.fn(),
  readContract: vi.fn(), estimateGas: vi.fn(), estimateFeesPerGas: vi.fn(),
}));
const keyStatusMock = vi.hoisted(() => vi.fn());
vi.mock("./chain", () => ({ client: chainMock, contract: (deployment: Deployment) => deployment, keyStatus: keyStatusMock }));
vi.mock("@qorechain/pqc", () => ({ mldsa: { verify: () => true } }));

const account = "0x1111111111111111111111111111111111111111";
const receiver = "0x2222222222222222222222222222222222222222";
const deployment: Deployment = { address: receiver, block: 25n, transactionHash: zeroHash };
const action: Action = { kind: "plan", planHash: `0x${"ab".repeat(32)}` };
const signature: Hex = `0x${"11".repeat(4627)}`;
const transactionHash: Hex = `0x${"42".repeat(32)}`;
const windowMock = {
  found: true, live: true, native_only: false, opened_height: "30", expiry_height: "50",
  allowed_targets: [receiver], validators: [], staking_validators: [], ibc_receivers: [],
  remaining_blocks: "10", remaining_txs: "1", remaining_value: "250",
};

function walletMock() {
  const qorAddress = toQorAddress(account);
  const request = vi.fn<Wallet["evm"]["request"]>(async ({ method }) => {
    if (method === "eth_chainId") return "0x2648";
    if (method === "eth_accounts") return [account];
    if (method === "eth_sendTransaction") return transactionHash;
    throw new Error(`Unexpected QoreX request ${method}`);
  });
  const wallet: Wallet = {
    address: account, qorAddress, accounts: [account], evm: { request },
    native: {
      capabilities: [], enable: vi.fn(), listAccounts: vi.fn(),
      getKey: vi.fn().mockResolvedValue({ bech32Address: qorAddress }),
    },
  };
  return { wallet, request };
}

function mockWindow(row: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(row))));
}

beforeEach(() => {
  chainMock.getChainId.mockResolvedValue(9800);
  chainMock.getBlockNumber.mockResolvedValue(40n);
  chainMock.request.mockResolvedValue("0x6");
  chainMock.estimateGas.mockResolvedValue(100_000n);
  chainMock.estimateFeesPerGas.mockResolvedValue({ maxFeePerGas: 2_500_000_000n, maxPriorityFeePerGas: 10_000_000n });
  chainMock.readContract.mockImplementation(({ functionName }) => {
    if (functionName === "nonces") return 3n;
    if (functionName === "headOf") return zeroHash;
    if (functionName === "expectedPlanMessage") return expectedMessage(signingData(action, receiver, account, 3n, zeroHash));
    throw new Error(`Unexpected read of ${functionName}`);
  });
  keyStatusMock.mockResolvedValue({ registered: true, algorithm: 1, proven: true, pubkey: `0x${"01".repeat(2592)}` });
  mockWindow(windowMock);
});

afterEach(() => vi.unstubAllGlobals());

describe("QoreX send authorization", () => {
  it.each([
    ["a REST failure", () => vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")))],
    ["an incomplete scope", () => mockWindow({ ...windowMock, validators: undefined })],
    ["a missing window", () => mockWindow({ ...windowMock, found: false })],
    ["a closed window", () => mockWindow({ ...windowMock, live: false })],
    ["unrestricted targets", () => mockWindow({ ...windowMock, allowed_targets: [] })],
    ["multiple targets", () => mockWindow({ ...windowMock, allowed_targets: [receiver, account] })],
    ["an additional scope", () => mockWindow({ ...windowMock, validators: [account] })],
    ["another target", () => mockWindow({ ...windowMock, allowed_targets: [account] })],
    ["a native-only window", () => mockWindow({ ...windowMock, native_only: true })],
    ["an expired window", () => mockWindow({ ...windowMock, expiry_height: "40" })],
    ["an exhausted slot budget", () => mockWindow({ ...windowMock, remaining_txs: "0" })],
    ["an insufficient maximum fee", () => mockWindow({ ...windowMock, remaining_value: "249" })],
  ])("blocks dispatch with %s", async (_label, updateWindow) => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const reviewed = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    updateWindow();
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, reviewed)).rejects.toThrow(/window/i);
    expect(request.mock.calls.some(([{ method }]) => method === "eth_sendTransaction")).toBe(false);
  });

  it("stops if the reviewed pending nonce changed", async () => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const reviewed = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    chainMock.request.mockResolvedValue("0x7");
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, reviewed)).rejects.toThrow(/review/i);
    expect(request.mock.calls.some(([{ method }]) => method === "eth_sendTransaction")).toBe(false);
  });

  it("requires a canonical RPC quantity after verifying the window", async () => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const reviewed = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    chainMock.request.mockResolvedValue("6");
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, reviewed)).rejects.toThrow(/invalid EVM nonce/i);
    expect(request.mock.calls.some(([{ method }]) => method === "eth_sendTransaction")).toBe(false);
  });

  it("stops if a different window replaced the one reviewed", async () => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const reviewed = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    mockWindow({ ...windowMock, opened_height: "31" });
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, reviewed)).rejects.toThrow(/review/i);
    expect(request.mock.calls.some(([{ method }]) => method === "eth_sendTransaction")).toBe(false);
  });

  it("dispatches the exact reviewed Diana request with zero value and a fee equal to its budget", async () => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const reviewed = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    expect(reviewed.fees.feeUqor).toBe(250n);
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, reviewed)).resolves.toBe(transactionHash);
    expect(request).toHaveBeenLastCalledWith({ method: "eth_sendTransaction", params: [{
      chainId: "0x2648", from: account, to: receiver, value: "0x0", nonce: "0x6", data: reviewed.data,
      gas: "0x186a0", maxFeePerGas: "0x9502f900", maxPriorityFeePerGas: "0x989680",
    }] });
  });
});
