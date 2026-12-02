import { toQorAddress } from "@qorechain/evm/window";
import { describe, expect, it, vi } from "vitest";
import { requestWalletAccess, signWithQorex, type Wallet } from "./qorex";

const account = "0x1111111111111111111111111111111111111111";
const other = "0x2222222222222222222222222222222222222222";
const noSignature = () => Promise.reject(new Error("Unexpected signing request"));

function walletMock({ accounts = [other, account], selected = account, chain = "0x2648" }: {
  accounts?: Wallet["accounts"]; selected?: Wallet["address"]; chain?: string;
} = {}) {
  const addressBytes = Array.from(Buffer.from(selected.slice(2), "hex"));
  const qorAddress = toQorAddress(account);
  const request = vi.fn<Wallet["evm"]["request"]>(async ({ method }) => {
    if (method === "eth_chainId") return chain;
    if (method === "eth_accounts" || method === "eth_requestAccounts") return accounts;
    throw new Error(\`Unexpected wallet request \${method}\`);
  });
  const native = {
    capabilities: ["signArbitrary"],
    enable: vi.fn(async () => null),
    getKey: vi.fn(async () => ({
      name: "QoreX", algo: "ethsecp256k1", pubKey: [2, ...Array<number>(32).fill(1)],
      address: addressBytes, bech32Address: toQorAddress(selected), isNanoLedger: false, isKeystone: false,
    })),
    listAccounts: vi.fn(async () => ({ accounts: [], activeIndex: 0 })),
    signArbitrary: vi.fn<NonNullable<Wallet["native"]["signArbitrary"]>>(noSignature),
  } satisfies Wallet["native"];
  const wallet: Wallet = { address: account, qorAddress, accounts: [account], evm: { request }, native };
  return { wallet, native, request };
}

describe("QoreX signer checks", () => {
  it("wakes an auto-locked wallet and reauthorizes the selected signer", async () => {
    const { wallet, native, request } = walletMock();
    await expect(requestWalletAccess(wallet)).resolves.toMatchObject({ address: account, qorAddress: wallet.qorAddress });
    expect(native.enable).toHaveBeenCalledWith("qorechain-diana");
    expect(request.mock.calls.map(([{ method }]) => method)).toEqual(["eth_chainId", "eth_requestAccounts", "eth_chainId"]);
  });

  it("stops safely when the user has not unlocked or granted account access", async () => {
    const { wallet, native, request } = walletMock({ accounts: [] });
    await expect(requestWalletAccess(wallet)).rejects.toThrow(/unlock QoreX and reconnect/i);
    expect(native.enable).toHaveBeenCalledTimes(1);
    expect(native.getKey).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("refuses to continue after the selected signer changes", async () => {
    const { wallet, native } = walletMock({ accounts: [other], selected: other });
    await expect(requestWalletAccess(wallet)).rejects.toThrow(/account changed/i);
    expect(native.signArbitrary).not.toHaveBeenCalled();
  });

  it("stops before requesting account access or a signature on another EVM chain", async () => {
    const { wallet, native, request } = walletMock({ chain: "0x1" });
    await expect(signWithQorex(wallet, "shotlog-test")).rejects.toThrow(/switch QoreX to testnet/i);
    expect(request.mock.calls.map(([{ method }]) => method)).toEqual(["eth_chainId"]);
    expect(native.enable).not.toHaveBeenCalled();
    expect(native.getKey).not.toHaveBeenCalled();
    expect(native.signArbitrary).not.toHaveBeenCalled();
  });

  it("refuses a signature if Diana is left while the account is being checked", async () => {
    const { wallet, native, request } = walletMock();
    request.mockResolvedValueOnce("0x2648").mockResolvedValueOnce([account]).mockResolvedValueOnce("0x1");
    await expect(signWithQorex(wallet, "shotlog-test")).rejects.toThrow(/switch QoreX to testnet/i);
    expect(native.signArbitrary).not.toHaveBeenCalled();
  });

  it("passes the inner signing data to QoreX and reads its ML-DSA bytes", async () => {
    const { wallet, native } = walletMock();
    const bytes = Buffer.alloc(4627, 0xab);
    native.signArbitrary.mockResolvedValue({ pq: { algorithmId: 1, signature: bytes.toString("base64") } });
    await expect(signWithQorex(wallet, "shotlog-test")).resolves.toBe(\`0x\${"ab".repeat(4627)}\`);
    expect(native.signArbitrary).toHaveBeenCalledWith("qorechain-diana", wallet.qorAddress, "shotlog-test");
    expect(native.enable).toHaveBeenCalledTimes(1);
  });
});
