import {
  decodeFunctionData, encodeAbiParameters, getAbiItem, hexToString, keccak256, parseEventLogs, size,
  type Address, type Hex, type Log,
} from "viem";
import { client, contract, keyStatus, readRun } from "./chain";
import { EVM_CHAIN_ID, isHash, type Deployment } from "./config";
import { expectedMessage, signingData, type Action } from "./message";
import { shotLogAbi } from "./shotlogAbi";
import { verifySignature } from "./write";

const submitted = getAbiItem({ abi: shotLogAbi, name: "RunSubmitted" });

type RunFields = Omit<Awaited<ReturnType<typeof readRun>>, "agrees" | "disagrees">;
export type PublicRunRecord = { id: bigint; run: RunFields; transactionHash: Hex | null };

type KeyEvidence = { registered: boolean; algorithm: number; proven: boolean; bytes: number; keyHash: Hex };
type HistoricalEvidence = {
  previousBlockNumber: bigint;
  previousBlockHash: Hex;
  previousNonce: bigint;
  endNonce: bigint;
  previousHead: Hex;
  endHead: Hex;
  previousKey: KeyEvidence;
  endKey: KeyEvidence;
};

type RunEvidence = {
  runId: bigint;
  run: RunFields;
  deployment: Deployment;
  transactionHash: Hex | null;
  chainId?: number;
  receipt?: { status: "success" | "reverted"; blockHash: Hex; transactionIndex: number; gasUsed: bigint };
  ledgerMatched?: true;
  eventNewHead?: Hex;
  signatureHash?: Hex;
  historical?: HistoricalEvidence;
  signing?: { nonce: bigint; authorHead: Hex; message: string; messageHash: Hex };
};

export type PublicRunVerification =
  | { status: "verified"; evidence: RunEvidence }
  | { status: "unavailable" | "mismatch"; reason: string; evidence: RunEvidence };

function same(left: Hex | null | undefined, right: Hex | undefined) {
  return left != null && right !== undefined && left.toLowerCase() === right.toLowerCase();
}

function sameRun(a: RunFields, b: RunFields) {
  return a.blockNumber === b.blockNumber && a.timestamp === b.timestamp && a.outcome === b.outcome &&
    same(a.author, b.author) && same(a.manifestHash, b.manifestHash) && same(a.resultHash, b.resultHash) &&
    same(a.planHash, b.planHash) && same(a.prevHead, b.prevHead) && same(a.keyHash, b.keyHash);
}

function decodeEvents(logs: Log[]) {
  return parseEventLogs({ abi: shotLogAbi, logs, strict: true });
}

type ActionLog = ReturnType<typeof decodeEvents>[number];
type SubmitLog = Extract<ActionLog, { eventName: "RunSubmitted" }>;
type Block = Awaited<ReturnType<typeof client.getBlock<false>>>;
type LogPosition = { transactionIndex: number; logIndex: number };

function logPositionKnown<T extends Log>(log: T, block: Block, address: Address): log is T & LogPosition {
  return log.removed === false && same(log.address, address) && same(log.blockHash, block.hash ?? undefined) &&
    log.blockNumber === block.number && log.transactionIndex !== null && log.logIndex !== null &&
    Number.isSafeInteger(log.transactionIndex) && log.transactionIndex >= 0 &&
    Number.isSafeInteger(log.logIndex) && log.logIndex >= 0 &&
    same(log.transactionHash, block.transactions[log.transactionIndex]);
}

function newHead({ runId, manifestHash, resultHash, outcome, prevHead }: SubmitLog["args"]) {
  return keccak256(encodeAbiParameters(
    [{ type: "uint256" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint8" }, { type: "bytes32" }],
    [runId, manifestHash, resultHash, outcome, prevHead],
  ));
}

function signerState(logs: (ActionLog & LogPosition)[], target: SubmitLog, state: HistoricalEvidence) {
  const ordered = logs.sort((a, b) => a.transactionIndex - b.transactionIndex || a.logIndex - b.logIndex);
  let nonce = state.previousNonce;
  let head = state.previousHead;
  let atSubmission: { nonce: bigint; head: Hex } | undefined;
  const positions = new Set<string>();
  for (const log of ordered) {
    const position = `${log.transactionIndex}/${log.logIndex}`;
    if (positions.has(position)) return;
    positions.add(position);

    if (same(log.transactionHash, target.transactionHash ?? undefined)) {
      if (log.eventName !== "RunSubmitted" || atSubmission || log.transactionIndex !== target.transactionIndex ||
          log.logIndex !== target.logIndex ||
          !same(log.data, target.data) || log.topics.length !== target.topics.length ||
          !log.topics.every((topic, index) => same(topic, target.topics[index]))) return;
      atSubmission = { nonce, head };
    }

    const signer = log.eventName === "Attested" ? log.args.attester : log.args.author;
    if (!same(signer, target.args.author)) continue;
    // All three actions consume one ShotLog nonce. Only a submission moves the author head.
    nonce++;
    if (log.eventName === "RunSubmitted") {
      if (!same(head, log.args.prevHead) || !same(newHead(log.args), log.args.newHead)) return;
      head = log.args.newHead;
    }
  }
  if (nonce === state.endNonce && same(head, state.endHead)) return atSubmission;
}

function describeKey({ pubkey, ...status }: Awaited<ReturnType<typeof keyStatus>>): KeyEvidence {
  return { ...status, bytes: size(pubkey), keyHash: keccak256(pubkey) };
}

function usableKey(key: KeyEvidence, recordedKeyHash: Hex) {
  return key.registered && key.algorithm === 1 && key.proven && key.bytes === 2592 && same(key.keyHash, recordedKeyHash);
}

export async function verifyPublicRun(
  deployment: Deployment,
  { id, run, transactionHash }: PublicRunRecord,
  signal?: AbortSignal,
): Promise<PublicRunVerification> {
  const { author, blockNumber, timestamp, outcome, manifestHash, resultHash, planHash, prevHead, keyHash } = run;
  const evidence: RunEvidence = {
    runId: id, deployment, transactionHash,
    run: { author, blockNumber, timestamp, outcome, manifestHash, resultHash, planHash, prevHead, keyHash },
  };
  const unavailable = (reason: string): PublicRunVerification => ({ status: "unavailable", reason, evidence });
  const mismatch = (reason: string): PublicRunVerification => ({ status: "mismatch", reason, evidence });
  let pending = "Diana's RPC did not return the network or transaction evidence. Try again.";
  try {
    signal?.throwIfAborted();
    evidence.chainId = await client.getChainId();
    if (evidence.chainId !== EVM_CHAIN_ID) return unavailable("The RPC endpoint is on a different network.");
    if (blockNumber < deployment.block) return mismatch("The run predates the configured deployment.");
    if (!transactionHash) {
      const [candidate] = await client.getLogs({
        address: deployment.address, event: submitted,
        args: { runId: id }, fromBlock: blockNumber, toBlock: blockNumber, strict: true,
      });
      transactionHash = candidate?.transactionHash ?? null;
      evidence.transactionHash = transactionHash;
    }
    if (!transactionHash) return unavailable("Diana did not return the submission transaction for this run.");
    signal?.throwIfAborted();
    const [receipt, tx, block, creation] = await Promise.all([
      client.getTransactionReceipt({ hash: transactionHash }), client.getTransaction({ hash: transactionHash }),
      client.getBlock({ blockNumber }), client.getTransactionReceipt({ hash: deployment.transactionHash }),
    ]);
    evidence.receipt = {
      status: receipt.status, blockHash: receipt.blockHash, transactionIndex: receipt.transactionIndex, gasUsed: receipt.gasUsed,
    };
    if (creation.status !== "success" || !same(creation.transactionHash, deployment.transactionHash) ||
        creation.to !== null || !same(creation.contractAddress, deployment.address) || creation.blockNumber !== deployment.block) {
      return mismatch("The creation receipt does not match the configured ShotLog deployment.");
    }
    if (receipt.status === "reverted") return mismatch("Diana reports that the submission transaction reverted.");
    if (receipt.status !== "success") return unavailable("Diana did not return a readable submission receipt status.");
    if (!same(tx.from, author) || !same(receipt.from, author)) {
      return mismatch("The transaction sender does not match the recorded author.");
    }
    if (!same(tx.to, deployment.address) || !same(receipt.to, deployment.address) || tx.value !== 0n ||
        (tx.chainId !== undefined && tx.chainId !== EVM_CHAIN_ID)) {
      return mismatch("The transaction does not match a zero-value submission to the configured Diana deployment.");
    }
    if (!isHash(block.hash) || !isHash(block.parentHash) || block.number !== blockNumber ||
        receipt.blockNumber !== blockNumber || tx.blockNumber !== blockNumber ||
        !same(receipt.blockHash, block.hash) || !same(tx.blockHash, block.hash) ||
        receipt.transactionIndex !== tx.transactionIndex || !same(block.transactions[receipt.transactionIndex], transactionHash) ||
        !same(tx.hash, transactionHash) || !same(receipt.transactionHash, transactionHash)) {
      return unavailable("Diana did not place the transaction and receipt at the same canonical block position.");
    }
    if (timestamp !== block.timestamp) return mismatch("The ledger timestamp does not match the submission block.");

    const decoded = decodeSubmission(tx.input);
    if (!decoded) return mismatch("The transaction does not contain readable submitRun calldata.");
    const [sentManifest, sentResult, sentOutcome, sentPlan, signature] = decoded;
    if (!same(sentManifest, manifestHash) || !same(sentResult, resultHash) || sentOutcome !== outcome ||
        !same(sentPlan, planHash) || (sentOutcome !== 0 && sentOutcome !== 1 && sentOutcome !== 2)) {
      return mismatch("The submitRun arguments do not match the recorded manifest, result, outcome and plan.");
    }
    const logs = parseEventLogs({
      abi: shotLogAbi, eventName: "RunSubmitted", strict: true,
      logs: receipt.logs.filter((log) => same(log.address, deployment.address)),
    });
    const [event] = logs;
    if (logs.length !== 1 || event.args.runId !== id || !same(event.args.author, author) || event.args.outcome !== outcome ||
        !same(event.args.manifestHash, manifestHash) || !same(event.args.resultHash, resultHash) ||
        !same(event.args.planHash, planHash) || !same(event.args.prevHead, prevHead) || !same(event.args.keyHash, keyHash) ||
        !same(event.args.newHead, newHead(event.args))) {
      return mismatch("The RunSubmitted receipt event does not match the ledger record and author head.");
    }
    if (!logPositionKnown(event, block, deployment.address) || event.transactionIndex !== receipt.transactionIndex ||
        !same(event.transactionHash, transactionHash)) {
      return unavailable("Diana did not return the canonical position of the RunSubmitted event.");
    }
    evidence.ledgerMatched = true;
    evidence.eventNewHead = event.args.newHead;
    evidence.signatureHash = keccak256(signature);

    pending = "Diana did not return the historical contract, key or event evidence for this block. Try again.";
    signal?.throwIfAborted();
    const before = { blockHash: block.parentHash, requireCanonical: true } as const;
    const after = { blockHash: block.hash, requireCanonical: true } as const;
    const ledger = contract(deployment);
    const readSignerState = (at: typeof before) => Promise.all([
      client.readContract({ ...ledger, ...at, functionName: "nonces", args: [author] }),
      client.readContract({ ...ledger, ...at, functionName: "headOf", args: [author] }),
      keyStatus(author, at),
    ]);
    const [previous, end, archived, advertised, rawEvents] = await Promise.all([
      readSignerState(before), readSignerState(after), readRun(deployment, id, after),
      client.readContract({
        ...ledger, ...before, functionName: "expectedSubmitMessage",
        args: [author, manifestHash, resultHash, sentOutcome, planHash],
      }),
      client.getLogs({ address: deployment.address, blockHash: block.hash }),
    ]);
    if (!sameRun(run, archived)) return unavailable("Diana returned an archived run that differs from the receipt and displayed record.");
    const historical = {
      previousBlockNumber: blockNumber - 1n, previousBlockHash: block.parentHash,
      previousNonce: previous[0], endNonce: end[0], previousHead: previous[1], endHead: end[1],
      previousKey: describeKey(previous[2]), endKey: describeKey(end[2]),
    };
    evidence.historical = historical;
    const action: Action = { kind: "submit", manifestHash, resultHash, outcome: sentOutcome, planHash };
    const messageFor = (nonce: bigint, head: Hex) => expectedMessage(signingData(action, deployment.address, author, nonce, head));
    if (!same(advertised, messageFor(historical.previousNonce, historical.previousHead))) {
      return unavailable("The archived signing domain does not match ShotLog's Diana message format.");
    }
    const events = decodeEvents(rawEvents);
    const ordered = events.length === rawEvents.length &&
      events.every((log): log is ActionLog & LogPosition => logPositionKnown(log, block, deployment.address));
    const atSubmission = ordered ? signerState(events, event, historical) : undefined;
    if (!atSubmission) return unavailable("Diana's same-block events and historical state did not establish the signing nonce and author head.");
    if (!usableKey(historical.previousKey, keyHash) || !usableKey(historical.endKey, keyHash)) {
      return unavailable("The historical key evidence does not establish the registered and proven ML-DSA-87 key recorded for this run.");
    }

    pending = "The local ML-DSA-87 verifier could not complete the signature check. Try again.";
    const { nonce, head } = atSubmission;
    const data = signingData(action, deployment.address, author, nonce, head);
    const message = expectedMessage(data);
    evidence.signing = { nonce, authorHead: head, message: hexToString(message), messageHash: keccak256(message) };
    signal?.throwIfAborted();
    try {
      await verifySignature({ data, message, pubkey: previous[2].pubkey, nonce }, signature);
    } catch (error) {
      if (error instanceof Error && error.message === "BadSignature") {
        return mismatch("The ML-DSA-87 signature does not verify against the reconstructed message and historical key.");
      }
      throw error;
    }
    signal?.throwIfAborted();
    return { status: "verified", evidence };
  } catch {
    signal?.throwIfAborted();
    return unavailable(pending);
  }
}

function decodeSubmission(input: Hex) {
  try {
    const decoded = decodeFunctionData({ abi: shotLogAbi, data: input });
    return decoded.functionName === "submitRun" ? decoded.args : undefined;
  } catch {
    return undefined;
  }
}
