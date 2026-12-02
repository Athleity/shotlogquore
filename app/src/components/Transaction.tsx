import "../workflow.css";
import { useRef, useState } from "react";
import { hexToString, type Address, type Hex } from "viem";
import { client, confirmAction } from "../lib/chain";
import type { Deployment } from "../lib/config";
import { explain, type Issue } from "../lib/errors";
import type { Action } from "../lib/message";
import { canSign, signWithQorex, type Wallet } from "../lib/qorex";
import { matchesQorexReview, prepareAction, prepareQorexSend, QorexSendUncertain, readQorexAuthorization, requireSameAuthorization, sendWithQorex,
  verifySignature, type Prepared, type QorexAuthorization, type QorexSendReview } from "../lib/write";
import { ExplorerLink, Fingerprint, IssueView, Link, saveJson } from "./Ui";

type Stage = "ready" | "preparing" | "signing" | "verifying" | "reviewing" | "waiting" | "confirming" | "pending" | "confirmed" | "changed" | "uncertain" | "failed";
const titles: Record<Stage, string> = {
  ready: "Ready to prepare", preparing: "Preparing the message", signing: "Signing in QoreX", verifying: "Verifying signature locally",
  reviewing: "Checking gas, nonce and window", waiting: "Waiting for QoreX approval", confirming: "Confirming on Diana",
  pending: "Sent. Confirmation check pending", confirmed: "Confirmed", changed: "Confirmed. Transaction terms changed",
  uncertain: "Check QoreX activity", failed: "Failed",
};

export function Transaction({ action, deployment, wallet, connect, onConfirmed, onBusyChange }: {
  action: Action; deployment: Deployment | null; wallet: Wallet | null;
  connect: () => void; onConfirmed?: () => void; onBusyChange?: (busy: boolean) => void;
}) {
  const [stage, setStage] = useState<Stage>("ready");
  const [issue, setIssue] = useState<Issue | null>(null);
  const [prepared, setPrepared] = useState<(Prepared & { signer: Address; authorization: QorexAuthorization }) | null>(null);
  const [signature, setSignature] = useState<Hex | null>(null);
  const [sendReview, setSendReview] = useState<QorexSendReview | null>(null);
  const [sent, setSent] = useState<{ hash: Hex; review: QorexSendReview } | null>(null);
  const [runId, setRunId] = useState<bigint | null>(null);
  const busy = useRef(false);
  const working = ["preparing", "signing", "verifying", "reviewing", "waiting", "confirming"].includes(stage);
  const current = prepared?.signer === wallet?.address ? prepared : null;
  const unlocked = Boolean(wallet && canSign(wallet) && !working && !sent && stage !== "uncertain");

  async function handle(operation: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    onBusyChange?.(true);
    setIssue(null);
    try { await operation(); }
    catch (error) { setIssue(explain(error)); setStage(error instanceof QorexSendUncertain ? "uncertain" : "failed"); }
    finally { busy.current = false; onBusyChange?.(false); }
  }

  async function prepare() {
    if (!deployment || !wallet || sent) return;
    await handle(async () => {
      setPrepared(null);
      setSignature(null);
      setSendReview(null);
      setStage("preparing");
      const [message, authorization] = await Promise.all([
        prepareAction(deployment, action, wallet.address), readQorexAuthorization(deployment, wallet),
      ]);
      setPrepared({ ...message, signer: wallet.address, authorization });
      setStage("ready");
    });
  }

  async function sign() {
    if (!deployment || !wallet || !current || sent) return;
    await handle(async () => {
      setSignature(null);
      setSendReview(null);
      setStage("signing");
      const [latest, authorization] = await Promise.all([
        prepareAction(deployment, action, wallet.address), readQorexAuthorization(deployment, wallet),
      ]);
      requireSameAuthorization(current.authorization, authorization);
      if (current.message !== latest.message || current.pubkey !== latest.pubkey) {
        throw new Error("The signing state changed. Refresh the message before approving a signature.");
      }
      const signed = await signWithQorex(wallet, current.data);
      setStage("verifying");
      await verifySignature(current, signed);
      setSignature(signed);
      setStage("ready");
    });
  }

  async function confirm(transaction: NonNullable<typeof sent>) {
    if (!deployment) return;
    setStage("confirming");
    const receipt = await client.waitForTransactionReceipt({ hash: transaction.hash, timeout: 40000 });
    if (receipt.transactionHash !== transaction.hash) setSent({ ...transaction, hash: receipt.transactionHash });
    if (receipt.status === "reverted") {
      setStage("failed");
      try {
        await client.call({ to: deployment.address, data: transaction.review.data, account: transaction.review.from, blockNumber: receipt.blockNumber });
        setIssue({ message: "The transaction reverted on diana. Review the receipt before preparing a new transaction." });
      } catch (error) {
        const decoded = explain(error);
        setIssue({ message: `The transaction reverted on diana. ${decoded.message}`, detail: decoded.detail });
      }
      return;
    }
    const result = confirmAction(deployment, action, transaction.review.from, receipt.logs);
    if (receipt.from.toLowerCase() !== transaction.review.from.toLowerCase() ||
        receipt.to?.toLowerCase() !== deployment.address.toLowerCase() || !result.confirmed) {
      setStage("failed");
      setIssue({ message: "The receipt does not contain the requested ShotLog action. Review the transaction in QoreX." });
      return;
    }
    const mined = await client.getTransaction({ hash: receipt.transactionHash });
    const matches = matchesQorexReview(mined, transaction.review);
    setStage(matches ? "confirmed" : "changed");
    if (!matches) setIssue({ message: "Diana confirmed the requested action. The mined transaction differs from the reviewed network, nonce, payload, or fee terms. Inspect the receipt before taking another action." });
    if (result.runId !== undefined) setRunId(result.runId);
    onConfirmed?.();
  }

  async function confirmSafely(transaction: NonNullable<typeof sent>) {
    try { await confirm(transaction); }
    catch (error) {
      setStage("pending");
      setIssue({ message: "Diana did not return all the confirmation details yet. Check the same transaction again.", detail: explain(error).detail });
    }
  }

  async function reviewTransaction() {
    if (!deployment || !wallet || !current || !signature || sent) return;
    await handle(async () => {
      setStage("reviewing");
      setSendReview(null);
      setSendReview(await prepareQorexSend(deployment, action, wallet, current, signature));
      setStage("ready");
    });
  }

  async function send() {
    if (!deployment || !wallet || !current || !signature || !sendReview || sent) return;
    await handle(async () => {
      setStage("waiting");
      const hash = await sendWithQorex(deployment, action, wallet, current, signature, sendReview);
      const transaction = { hash, review: sendReview };
      setSent(transaction);
      await confirmSafely(transaction);
    });
  }

  const label = action.kind === "plan" ? "Commit plan" : action.kind === "attest" ? "Send attestation" : "Send run";
  const functionName = action.kind === "plan" ? "commitPlan" : action.kind === "attest" ? "attest" : "submitRun";
  const actionDownload = <button type="button" className="text-button" onClick={() => {
    const json = JSON.stringify(action, (_, value: unknown) => typeof value === "bigint" ? value.toString() : value, 2);
    saveJson(`shotlog-${action.kind}.json`, `${json}\n`);
  }}>Download action for the operator CLI</button>;
  if (!deployment) return <div className="transaction"><p className="notice" role="status">Deployment on QoreChain diana is pending. You can save this fingerprint now.</p>{actionDownload}</div>;
  return <section className="transaction" aria-label="Sign and send">
    <h3>Sign and send</h3>
    {!wallet && <p>Connect QoreX to sign with your registered ML-DSA-87 key. <button type="button" className="text-button" onClick={connect}>Connect QoreX</button></p>}
    {wallet && !canSign(wallet) && <p className="notice">Update QoreX to a version with ML-DSA-87 message signing.</p>}
    <p className="transaction-status" role="status">{stage === "ready" ? sendReview && current ? "Transaction ready for separate approval" : signature && current ? "Signature verified locally" : current ? "Ready to sign" : titles.ready : titles[stage]}</p>
    {current && <dl className="record-fields message-fields">
      <div><dt>Network</dt><dd>QoreChain Diana (9800)</dd></div>
      <div><dt>Contract</dt><dd><Fingerprint value={deployment.address} label="contract address" /></dd></div>
      <div><dt>Signing account</dt><dd><Fingerprint value={current.signer} label="signing account" /></dd></div>
      <div><dt>Function</dt><dd><code>{functionName}</code></dd></div>
      <div><dt>ShotLog nonce</dt><dd>{current.nonce.toString()}</dd></div>
      <div><dt>Native value</dt><dd>0 QOR</dd></div>
      <div><dt>Pending EVM nonce</dt><dd>{(sendReview ?? current.authorization).evmNonce}</dd></div>
      <div><dt>Verified window</dt><dd>ShotLog only. Expires at block {(sendReview ?? current.authorization).window.expiryHeight.toString()}.</dd></div>
      <div><dt>Window fee budget</dt><dd>{(sendReview ?? current.authorization).window.remainingValue.toString()} uqor remaining</dd></div>
      {sendReview && <>
        <div><dt>Maximum transaction fee</dt><dd>{sendReview.fees.feeUqor.toString()} uqor</dd></div>
        <div><dt>Gas limit and fee cap</dt><dd>{sendReview.fees.gas.toString()} gas at {sendReview.fees.maxFeePerGas.toString()} wei per gas</dd></div>
      </>}
      <div><dt>Contract-checked signing message</dt><dd><pre>{hexToString(current.message)}</pre></dd></div>
    </dl>}
    {issue && <IssueView issue={issue} />}
    {stage === "uncertain" && <button type="button" className="button secondary" onClick={() => {
      setPrepared(null); setSignature(null); setSendReview(null); setIssue(null); setStage("ready");
    }}>I checked QoreX activity</button>}
    {signature && current && !sendReview && !sent && <p className="caption">Review the estimated fee before opening the transaction approval.</p>}
    {sendReview && <p className="caption">In QoreX, confirm that the account, Diana network, target and maximum fee match this review. Decline any changed scope.</p>}
    {sent && <div className="receipt">
      <Fingerprint value={sent.hash} label="transaction hash" />
      <ExplorerLink hash={sent.hash} />
      {runId !== null && <Link className="button primary" href={`/run/${runId}`}>Open run {runId.toString()} <span aria-hidden="true">→</span></Link>}
      {stage === "pending" && <button className="button secondary" type="button" onClick={() => void handle(() => confirmSafely(sent))}>Check receipt</button>}
      {stage === "failed" && <button className="button secondary" type="button" onClick={() => {
        setSent(null); setSignature(null); setPrepared(null); setSendReview(null); setIssue(null); setStage("ready");
      }}>Prepare a new attempt</button>}
    </div>}
    {!sent && <div className="approval-groups">
      <section className="approval-group" aria-label="Message signature">
        <h4>Message signature</h4>
        <p className="caption">Sign the prepared message with your registered key.</p>
        <div className="actions">
          <button className={`button ${current ? "secondary" : "primary"}`} type="button" disabled={!unlocked} onClick={() => void prepare()}>{current ? "Refresh message" : "Prepare message"}</button>
          <button className={`button ${current && !signature ? "primary" : "secondary"}`} type="button" disabled={!unlocked || !current} onClick={() => void sign()}>Sign in QoreX</button>
        </div>
      </section>
      <section className="approval-group" aria-label="Diana transaction">
        <h4>Diana transaction</h4>
        <p className="caption">After signature verification, review the fee and approve a separate transaction to publish.</p>
        {signature && current && <div className="actions"><button className={`button ${sendReview ? "secondary" : "primary"}`} type="button" disabled={!unlocked} onClick={() => void reviewTransaction()}>Review transaction</button></div>}
        {sendReview && current && <div className="actions"><button className="button primary" type="button" disabled={!unlocked || stage !== "ready"} onClick={() => void send()}>{label}</button></div>}
      </section>
    </div>}
    <details className="form-details"><summary>Operator CLI</summary>{actionDownload}</details>
  </section>;
}
