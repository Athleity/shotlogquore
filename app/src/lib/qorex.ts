import { toEvmAddress } from "@qorechain/evm/window";
import { discoverQorexEip1193, getQorexNative, hasCapability, type Eip1193ProviderLike, type QorexNativeProvider } from "@qorechain/qorex-types";
import { getAddress, isAddress, toHex, type Address } from "viem";
import { COSMOS_CHAIN_ID, EVM_CHAIN_ID } from "./config";

type Native = Pick<QorexNativeProvider, "capabilities" | "enable" | "getKey" | "listAccounts"> & {
  signArbitrary?: (chainId: string, signer: string, data: string) => Promise<unknown>;
};

export type Wallet = { address: Address; qorAddress: string; accounts: Address[]; evm: Eip1193ProviderLike; native: Native };

async function checkNetwork(evm: Eip1193ProviderLike) {
  const chain = await evm.request({ method: "eth_chainId" });
  if (typeof chain !== "string" || !/^0x[0-9a-f]+$/i.test(chain) || BigInt(chain) !== BigInt(EVM_CHAIN_ID)) {
    throw new Error("Switch QoreX to testnet (diana), then reconnect.");
  }
}

async function walletAccount(evm: Eip1193ProviderLike, native: Native, request: boolean): Promise<Wallet> {
  await checkNetwork(evm);

  // These are deliberate, user-initiated access requests. Unlike eth_accounts,
  // enable + eth_requestAccounts wake an auto-locked QoreX wallet.
  if (request) await native.enable(COSMOS_CHAIN_ID);
  const accountsValue = await evm.request({ method: request ? "eth_requestAccounts" : "eth_accounts" });
  const accounts = Array.isArray(accountsValue) ? accountsValue.filter((value): value is Address =>
    typeof value === "string" && isAddress(value, { strict: false })).map((value) => getAddress(value)) : [];
  if (!accounts.length) {
    throw new Error("QoreX has not granted this site EVM account access. Unlock QoreX and reconnect this site.");
  }

  const key = await native.getKey(COSMOS_CHAIN_ID);
  if (key.algo !== "ethsecp256k1") {
    throw new Error("ShotLog publishing on Diana's EVM lane requires an Ethereum-style coin-60 account. Select or add a coin-60 account in QoreX, then reconnect.");
  }
  const qorAddress = key.bech32Address;

  // listAccounts is an extension capability. The in-app browser does not expose it,
  // so account matching below remains the cross-platform source of truth.
  if (request && typeof native.listAccounts === "function" && hasCapability(native, "listAccounts")) {
    const { accounts: nativeAccounts, activeIndex } = await native.listAccounts();
    const active = nativeAccounts.find(({ index }) => index === activeIndex);
    if (!active || active.address !== qorAddress) {
      throw new Error("QoreX changed the selected account. Reconnect and choose the intended coin-60 account.");
    }
  }

  const nativeAddress = getAddress(toEvmAddress(qorAddress));
  const address = accounts.find((value) => value === nativeAddress);
  if (!address) {
    throw new Error("The QoreX native and EVM accounts do not match. Select the same coin-60 account in QoreX and reconnect.");
  }
  await checkNetwork(evm);
  return { address, qorAddress, accounts, evm, native };
}

export async function connectQorex(request = true): Promise<Wallet> {
  const provider = await discoverQorexEip1193({ timeoutMs: 500 });
  const evm = provider ?? window.qorex?.evm;
  const native: Native | undefined = getQorexNative();
  if (!evm || !native) throw new Error("Open this page in QoreX or install the QoreX extension.");
  return walletAccount(evm, native, request);
}

/**
 * Revalidate the selected signer during a user-initiated signing or send action.
 * Use the request path so QoreX can wake after auto-lock and re-authorise the site.
 * Never treat an empty eth_accounts result as proof that the user changed accounts:
 * while locked, QoreX intentionally returns an empty list for read-only requests.
 */
export async function requestWalletAccess(wallet: Wallet): Promise<Wallet> {
  const current = await walletAccount(wallet.evm, wallet.native, true);
  if (current.address !== wallet.address || current.qorAddress !== wallet.qorAddress) {
    throw new Error("The QoreX account changed. Reconnect and prepare a new signature.");
  }
  return current;
}

export function canSign(wallet: Wallet) {
  const capabilities = wallet.native.capabilities;
  // QoreX 1.2.0 exposed signArbitrary before declaring capabilities.
  return typeof wallet.native.signArbitrary === "function" &&
    (!capabilities?.length || hasCapability(wallet.native, "signArbitrary"));
}

export function extractSignature(value: unknown) {
  const envelope = value && typeof value === "object" && "pq" in value ? value.pq : null;
  if (!envelope || typeof envelope !== "object" || !("algorithmId" in envelope) || envelope.algorithmId !== 1 ||
      !("signature" in envelope) || typeof envelope.signature !== "string") {
    throw new Error("QoreX did not return the documented ML-DSA-87 signature. Check the wallet version.");
  }
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(envelope.signature), (character) => character.charCodeAt(0)); }
  catch { throw new Error("QoreX returned an unreadable signature."); }
  if (bytes.length !== 4627) throw new Error("The ML-DSA-87 signature must be 4,627 bytes.");
  return toHex(bytes);
}

export async function signWithQorex(wallet: Wallet, data: string) {
  await requestWalletAccess(wallet);
  if (!canSign(wallet) || !wallet.native.signArbitrary) throw new Error("Update QoreX to a version that supports message signing.");
  // The wallet retains both private keys. The contract and local verifier check the ML-DSA-87 bytes.
  const response = await wallet.native.signArbitrary(COSMOS_CHAIN_ID, wallet.qorAddress, data);
  return extractSignature(response);
}
