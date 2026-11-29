import { toHex, type Address, type Hex } from "viem";
import { COSMOS_CHAIN_ID } from "./config";

export const outcomes = ["Completed", "Failed", "Aborted"] as const;
export type Outcome = 0 | 1 | 2;

export type Action =
  | { kind: "plan"; planHash: Hex }
  | { kind: "submit"; manifestHash: Hex; resultHash: Hex; outcome: Outcome; planHash: Hex }
  | { kind: "attest"; runId: bigint; agrees: boolean; replicaResultHash: Hex };

export function signingData(action: Action, contract: Address, signer: Address, nonce: bigint, authorHead: Hex): string {
  // UNVERIFIED with an installed QoreX wallet. Keep Variant B in sync with ShotLog.sol.
  const domain = ["shotlog-v1", action.kind, contract.toLowerCase(), signer.toLowerCase(), nonce.toString()];
  switch (action.kind) {
    case "plan":
      return [...domain, action.planHash.toLowerCase()].join("|");
    case "submit":
      return [...domain, action.manifestHash.toLowerCase(), action.resultHash.toLowerCase(), action.outcome.toString(),
        action.planHash.toLowerCase(), authorHead.toLowerCase()].join("|");
    case "attest":
      return [...domain, action.runId.toString(), action.agrees ? "1" : "0", action.replicaResultHash.toLowerCase()].join("|");
  }
}

export function expectedMessage(data: string): Hex {
  return toHex(`qorechain-msg-v1|${COSMOS_CHAIN_ID}|${data}`);
}
