import { toQorAddress } from "@qorechain/evm/window";
import { zeroHash, type Hex } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

function walletMock() {
  const qorAddress = toQorAddress(account);
  const request = vi.fn<Wallet["evm"]["request"]>(async ({ method }) => {
    if (method === "eth_chainId") return "0x2648";
    if (method === "eth_accounts" || method === "eth_requestAccounts") return [account];
    if (method === "eth_sendTransaction") return transactionHash;
    throw new Error(`Unexpected QoreX request ${method}`);
  });
  const wallet: Wallet = {
    address: account, qorAddress, accounts: [account], evm: { request },
    native: {
      capabilities: [], enable: vi.fn(), listAccounts: vi.fn(),
      getKey: vi.fn().mockResolvedValue({ algo: "ethsecp256k1", bech32Address: qorAddress }),
    },
  };
  return { wallet, request };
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
});

describe("QoreX transaction-specific authorization", () => {
  it("requests the reviewed ShotLog transaction from QoreX without requiring a pre-opened window", async () => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const review = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    expect(review.to).toBe(receiver);
    expect(review.from).toBe(account);

    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, review)).resolves.toBe(transactionHash);

    expect(request).toHaveBeenCalledWith({
      method: "eth_sendTransaction",
      params: [{
        from: account,
        to: receiver,
        value: "0x0",
        data: review.data,
        gas: "0x186a0",
        maxFeePerGas: "0x9502f900",
        maxPriorityFeePerGas: "0x989680",
      }],
    });
    expect(request.mock.calls.some(([call]) => call.method === "eth_sendTransaction")).toBe(true);
  });

  it("does not send if the reviewed account changes", async () => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const review = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    wallet.address = "0x3333333333333333333333333333333333333333";
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, review)).rejects.toThrow();
    expect(request.mock.calls.some(([call]) => call.method === "eth_sendTransaction")).toBe(false);
  });

  it("does not send if the gas or fee quote changes after review", async () => {
    const { wallet, request } = walletMock();
    const prepared = await prepareAction(deployment, action, account);
    const review = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    chainMock.estimateGas.mockResolvedValue(110_000n);
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, review)).rejects.toThrow(/fee|gas/i);
    expect(request.mock.calls.some(([call]) => call.method === "eth_sendTransaction")).toBe(false);
  });

  it("does not report success if QoreX returns no transaction hash", async () => {
    const { wallet } = walletMock();
    wallet.evm.request = vi.fn(async ({ method }) => {
      if (method === "eth_chainId") return "0x2648";
      if (method === "eth_accounts" || method === "eth_requestAccounts") return [account];
      if (method === "eth_sendTransaction") return null;
      throw new Error(`Unexpected QoreX request ${method}`);
    });
    const prepared = await prepareAction(deployment, action, account);
    const review = await prepareQorexSend(deployment, action, wallet, prepared, signature);
    await expect(sendWithQorex(deployment, action, wallet, prepared, signature, review)).rejects.toThrow(/QoreX/i);
  });
});
