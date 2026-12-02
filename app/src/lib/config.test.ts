import { describe, expect, it } from "vitest";
import {
  COSMOS_CHAIN_ID,
  EVM_CHAIN_ID,
  diana,
  isHash,
  parseDeployment,
} from "./config";

const validDeployment = {
  chainId: 9800,
  cosmosChainId: "qorechain-diana",
  address: "0x810fcc10de0171ae0c4277c7233375a67258f389",
  block: "11111003",
  transactionHash:
    "0x8f845599e7d152608d28152dbf81559aa12f876e67a86f7548cdf14b05fefe9c",
};

describe("Diana chain configuration", () => {
  it("uses the expected EVM and Cosmos chain IDs", () => {
    expect(EVM_CHAIN_ID).toBe(9800);
    expect(COSMOS_CHAIN_ID).toBe("qorechain-diana");
    expect(diana.id).toBe(9800);
    expect(diana.testnet).toBe(true);
  });

  it("uses QOR as the native currency", () => {
    expect(diana.nativeCurrency).toEqual({
      name: "QoreChain",
      symbol: "QOR",
      decimals: 18,
    });
  });
});

describe("isHash", () => {
  it("accepts a valid 32-byte hexadecimal hash", () => {
    expect(isHash(validDeployment.transactionHash)).toBe(true);
  });

  it("accepts uppercase hexadecimal characters", () => {
    expect(isHash(`0x${"AB".repeat(32)}`)).toBe(true);
  });

  it.each([
    "",
    "1234",
    "0x1234",
    `0x${"g".repeat(64)}`,
    `0x${"a".repeat(63)}`,
    `0x${"a".repeat(65)}`,
    null,
    undefined,
    123,
  ])("rejects malformed hash: %s", (value) => {
    expect(isHash(value)).toBe(false);
  });
});

describe("parseDeployment", () => {
  it("accepts the actual Diana deployment record", () => {
    const result = parseDeployment(validDeployment);

    expect(result.address).toBe(
      "0x810fCC10De0171Ae0C4277C7233375a67258f389"
    );
    expect(result.block).toBe(11111003n);
    expect(result.transactionHash).toBe(
      validDeployment.transactionHash
    );
  });

  it("accepts additional deployment metadata without changing core fields", () => {
    const result = parseDeployment({
      ...validDeployment,
      compiler: {
        version: "0.8.24",
      },
    });

    expect(result.block).toBe(11111003n);
  });

  const invalidDeployments: Array<[string, unknown]> = [
    ["null value", null],
    ["undefined value", undefined],
    ["array instead of an object", []],
    ["wrong EVM chain", { ...validDeployment, chainId: 1 }],
    ["string EVM chain ID", { ...validDeployment, chainId: "9800" }],
    ["wrong Cosmos chain", { ...validDeployment, cosmosChainId: "wrong-chain" }],
    ["malformed address", { ...validDeployment, address: "not-an-address" }],
    ["zero address", { ...validDeployment, address: "0x0000000000000000000000000000000000000000" }],
    ["zero block", { ...validDeployment, block: "0" }],
    ["negative block", { ...validDeployment, block: "-1" }],
    ["leading-zero block", { ...validDeployment, block: "011" }],
    ["numeric block instead of a string", { ...validDeployment, block: 11111003 }],
    ["malformed transaction hash", { ...validDeployment, transactionHash: "0x1234" }],
    ["zero transaction hash", { ...validDeployment, transactionHash: `0x${"0".repeat(64)}` }],
  ];

  it.each(invalidDeployments)(
    "rejects %s",
    (_description, value) => {
      expect(() => parseDeployment(value)).toThrow();
    }
  );
});
