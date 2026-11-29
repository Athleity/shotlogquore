import { useRef, useState } from "react";
import { hexToString, type Address, type Hex } from "viem";
import { client, confirmAction } from "../lib/chain";
import type { Deployment } from "../lib/config";
import { explain, type Issue } from "../lib/errors";
import type { Action } from "../lib/message";
import { canSign, checkWallet, signWithQorex, type Wallet } from "../lib/qorex";
import { encodeAction, prepareAction, sendWithQorex, verifySignature, type Prepared } from "../lib/write";
import { ExplorerLink, Fingerprint, IssueView, Link, saveJson } from "./Ui";

type Stage = "ready" | "preparing" | "signing" | "verifying" | "waiting" | "confirming" | "pending" | "confirmed" | "failed";
const titles: Record<Stage, string> = {
  ready: "Ready to prepare", preparing: "Preparing the message", signing: "Signing in QoreX", verifying: "Verifying signature locally",
  waiting: "Waiting for wallet", confirming: "Confirming on diana", pending: "Sent. Receipt pending", confirmed: "Confirmed", failed: "Failed",
};

export function Transaction({ action, deployment, wallet, connect, onConfirmed, onBusyChange }: {
  action: Action; deployment: Deployment | null; wallet: Wallet | null;
  connect: () => void; onConfirmed?: () => void; onBusyChange?: (busy: boolean) => void;
}) {
  const [stage, setStage] = useState<Stage>("ready");
  const [issue, setIssue] = useState<Issue | null>(null);
  const [prepared, setPrepared] = useState<(Prepared & { signer: Address }) | null>(null);
  const [signature, setSignature] = useState<Hex | null>(null);
  const [sent, setSent] = useState<{ hash: Hex; from: Address; data: Hex } | null>(null);
  const [runId, setRunId] = useState<bigint | null>(null);
  const busy = useRef(false);
  const working = ["preparing", "signing", "verifying", "waiting", "confirming"].includes(stage);
  const current = prepared?.signer === wallet?.address ? prepared : null;
  const unlocked = Boolean(wallet && canSign(wallet) && !working && !sent);

  async function handle(operation: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    onBusyChange?.(true);
    setIssue(null);
    try { await operation(); }
    catch (error) { setIssue(explain(error)); setStage("failed"); }
    finally { busy.current = false; onBusyChange?.(false); }
  }

  async function prepare() {
    if (!deployment || !wallet || sent) return;
    await handle(async () => {
      setPrepared(null);
      setSignature(null);
      setStage("preparing");
      await checkWallet(wallet);
      const message = await prepareAction(deployment, action, wallet.address);
      setPrepared({ ...message, signer: wallet.address });
      setStage("ready");
    });
  }

  async function sign() {
    if (!wallet || !current || sent) return;
    await handle(async () => {
      setSignature(null);
      setStage("signing");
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
        await client.call({ to: deployment.address, data: transaction.data, account: transaction.from, blockNumber: receipt.blockNumber });
        setIssue({ message: "The transaction reverted on diana. Review the receipt before preparing a new transaction." });
      } catch (error) {
        const decoded = explain(error);
        setIssue({ message: `The transaction reverted on diana. ${decoded.message}`, detail: decoded.detail });
      }
      return;
    }
    const result = confirmAction(deployment, action, transaction.from, receipt.logs);
    if (!result.confirmed) {
      setStage("failed");
      setIssue({ message: "The receipt does not contain the requested ShotLog action. Review the transaction in QoreX." });
      return;
    }
    setStage("confirmed");
    if (result.runId !== undefined) setRunId(result.runId);
    onConfirmed?.();
  }

  async function confirmSafely(transaction: NonNullable<typeof sent>) {
    try { await confirm(transaction); }
    catch (error) {
      setStage("pending");
      setIssue({ message: "Diana did not return a receipt yet. Check the same transaction again.", detail: explain(error).detail });
    }
  }

  async function send() {
    if (!deployment || !wallet || !current || !signature || sent) return;
    await handle(async () => {
      setStage("waiting");
      const hash = await sendWithQorex(deployment, action, wallet, current, signature);
      const transaction = { hash, from: wallet.address, data: encodeAction(action, signature) };
      setSent(transaction);
      await confirmSafely(transaction);
    });
  }

  const label = action.kind === "plan" ? "Commit plan" : action.kind === "attest" ? "Send attestation" : "Send run";
  const actionDownload = <button type="button" className="text-button" onClick={() => {
    const json = JSON.stringify(action, (_, value: unknown) => typeof value === "bigint" ? value.toString() : value, 2);
    saveJson(`shotlog-${action.kind}.json`, `${json}\n`);
  }}>Download action for the operator CLI</button>;
  if (!deployment) return <div className="transaction"><p className="notice" role="status">Deployment on QoreChain diana is pending. You can save this fingerprint now.</p>{actionDownload}</div>;
  return <section className="transaction" aria-label="Sign and send">
    <h3>Sign and send</h3>
    {!wallet && <p>Connect QoreX to sign with your registered ML-DSA-87 key. <button type="button" className="text-button" onClick={connect}>Connect QoreX</button></p>}
    {wallet && !canSign(wallet) && <p className="notice">Update QoreX to a version with ML-DSA-87 message signing.</p>}
    <p className="transaction-status" role="status">{stage === "ready" ? signature && current ? "Signature verified locally" : current ? "Ready to sign" : titles.ready : titles[stage]}</p>
    {current && <dl className="record-fields message-fields">
      <div><dt>Contract</dt><dd><Fingerprint value={deployment.address} label="contract address" /></dd></div>
      <div><dt>Signing account</dt><dd><Fingerprint value={current.signer} label="signing account" /></dd></div>
      <div><dt>ShotLog nonce</dt><dd>{current.nonce.toString()}</dd></div>
      <div><dt>Message verified by the contract</dt><dd><pre>{hexToString(current.message)}</pre></dd></div>
    </dl>}
    {issue && <IssueView issue={issue} />}
    {signature && current && !sent && <p className="caption">If QoreX offers a window, approve it only if the listed target is the ShotLog contract above.</p>}
    {sent && <div className="receipt">
      <Fingerprint value={sent.hash} label="transaction hash" />
      <ExplorerLink hash={sent.hash} />
      {runId !== null && <Link className="button primary" href={`/run/${runId}`}>Open run {runId.toString()} <span aria-hidden="true">→</span></Link>}
      {stage === "pending" && <button className="button secondary" type="button" onClick={() => void handle(() => confirmSafely(sent))}>Check receipt</button>}
      {stage === "failed" && <button className="button secondary" type="button" onClick={() => {
        setSent(null); setSignature(null); setPrepared(null); setIssue(null); setStage("ready");
      }}>Prepare a new attempt</button>}
    </div>}
    {!sent && <div className="actions">
      <button className={`button ${current ? "secondary" : "primary"}`} type="button" disabled={!unlocked} onClick={() => void prepare()}>{current ? "Refresh message" : "Prepare message"}</button>
      <button className={`button ${current && !signature ? "primary" : "secondary"}`} type="button" disabled={!unlocked || !current} onClick={() => void sign()}>Sign in QoreX</button>
      <button className={`button ${signature ? "primary" : "secondary"}`} type="button" disabled={!unlocked || !current || !signature} onClick={() => void send()}>{label}</button>
    </div>}
    <details className="form-details"><summary>Operator CLI</summary>{actionDownload}</details>
  </section>;
}
