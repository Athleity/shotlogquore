import { useCallback, useState } from "react";
import { EXPLORER, type Deployment } from "../lib/config";
import { outcomes } from "../lib/message";
import { verifyPublicRun, type PublicRunRecord, type PublicRunVerification } from "../lib/publicVerification";
import { ExplorerLink, Fingerprint, IssueView, useResource } from "./Ui";

type Counts = { agrees: number; disagrees: number };
const limits = "Experiment execution, result accuracy and independent reproduction require separate evidence.";
const labels = { verified: "Verified", mismatch: "Mismatch", unavailable: "Unavailable" };

export function PublicRunVerificationPanel({ deployment, record, counts }: {
  deployment: Deployment; record: PublicRunRecord; counts?: Counts;
}) {
  const [attempt, setAttempt] = useState(0);
  const load = useCallback((signal: AbortSignal) => verifyPublicRun(deployment, record, signal), [deployment, record, attempt]);
  const result = useResource(load);
  const verification = result.status === "ready" ? result.value : null;
  const evidence = verification?.evidence;

  return <section className="panel" aria-labelledby="signature-verification-heading">
    <div className="panel-heading">
      <h2 id="signature-verification-heading">Ledger signature verification</h2>
      {verification && <span className={`status-tag ${verification.status === "verified" ? "success-tag" : verification.status === "mismatch" ? "mismatch-tag" : ""}`}>
        {labels[verification.status]}
      </span>}
    </div>
    <div className="panel-body">
      {result.status === "loading" && <p role="status">Checking the Diana receipt and historical signing evidence…</p>}
      {result.status === "error" && <IssueView issue={result.issue} />}
      {verification?.status === "verified" && <p className="notice success" role="status">
        The ML-DSA-87 signature verifies against the historical key and the signed ledger fields.
      </p>}
      {verification && verification.status !== "verified" && <p className="notice" role="status">{verification.reason}</p>}
      {evidence?.ledgerMatched && <p>The receipt, submission arguments and RunSubmitted event match the displayed ledger record.</p>}
      {evidence?.receipt && <dl className="record-fields">
        <div><dt>Submission block hash</dt><dd><Fingerprint value={evidence.receipt.blockHash} label="submission block hash" /></dd></div>
        {evidence.transactionHash && <div><dt>Receipt</dt><dd><ExplorerLink hash={evidence.transactionHash} /></dd></div>}
        {evidence.signing && <div><dt>ShotLog signing nonce</dt><dd>{evidence.signing.nonce.toString()}</dd></div>}
        {evidence.signatureHash && <div><dt>Signature fingerprint</dt><dd><Fingerprint value={evidence.signatureHash} label="signature fingerprint" /></dd></div>}
      </dl>}
      {evidence?.signing && <details className="message-fields">
        <summary>Signed message</summary>
        <pre>{evidence.signing.message}</pre>
      </details>}
      {verification && <p className="caption">{limits}</p>}
      {(verification || result.status === "error") && <div className="actions">
        {verification && <button type="button" className="button secondary" onClick={() => downloadReport(verification, counts)}>
          Download verification report
        </button>}
        {(result.status === "error" || verification?.status === "unavailable") &&
          <button type="button" className="text-button" onClick={() => setAttempt(attempt + 1)}>Check again</button>}
      </div>}
    </div>
  </section>;
}

function downloadReport(verification: PublicRunVerification, counts?: Counts) {
  const { evidence } = verification;
  const { deployment, run, runId, transactionHash, receipt, historical, signing } = evidence;
  const report = [
    `# ShotLog run ${runId} verification`, "",
    `Verification status **${labels[verification.status]}**`, "",
    verification.status === "verified"
      ? "The ML-DSA-87 signature verified locally against the reconstructed message and historical registered key."
      : verification.reason,
    "", "## Diana ledger evidence", "",
    `- EVM chain ID ${evidence.chainId ?? "unavailable"}`,
    `- Contract address \`${deployment.address}\``,
    `- Deployment transaction [${deployment.transactionHash}](${EXPLORER}/tx/${deployment.transactionHash})`,
    `- Run ID ${runId}`,
    `- Author \`${run.author}\``,
    `- Submission block ${run.blockNumber}`,
    `- Submission EVM timestamp ${run.timestamp}`,
    `- Outcome ${outcomes[run.outcome] ?? "unavailable"}`,
    `- Manifest fingerprint \`${run.manifestHash}\``,
    `- Result fingerprint \`${run.resultHash}\``,
    `- Plan fingerprint \`${run.planHash}\``,
    `- Recorded signing key fingerprint \`${run.keyHash}\``,
    `- Previous author head \`${run.prevHead}\``,
    transactionHash ? `- Submission transaction [${transactionHash}](${EXPLORER}/tx/${transactionHash})` : "- Submission transaction unavailable",
    ...(receipt ? [
      `- Receipt status ${receipt.status}`,
      `- Submission block hash \`${receipt.blockHash}\``,
      `- Transaction index ${receipt.transactionIndex}`,
    ] : []),
    ...(evidence.eventNewHead ? [`- Event's new author head \`${evidence.eventNewHead}\``] : []),
    ...(evidence.signatureHash ? [`- Signature fingerprint \`${evidence.signatureHash}\``] : []),
    `- Stored attestation counts at the last ledger read ${counts ? `${counts.agrees} agree and ${counts.disagrees} disagree` : "unavailable"}`,
    ...(historical ? [
      "", "## Historical signing state", "",
      `- Parent block ${historical.previousBlockNumber} with hash \`${historical.previousBlockHash}\``,
      `- ShotLog nonce at the parent and submission block boundaries ${historical.previousNonce} and ${historical.endNonce}`,
      `- Parent block key fingerprint \`${historical.previousKey.keyHash}\``,
      `- Submission block key fingerprint \`${historical.endKey.keyHash}\``,
      `- Parent block key status ${keyStatusText(historical.previousKey)}`,
      `- Submission block key status ${keyStatusText(historical.endKey)}`,
    ] : []),
    ...(signing ? [
      `- ShotLog nonce at submission ${signing.nonce}`,
      `- Author head at submission \`${signing.authorHead}\``,
      `- Signed message fingerprint \`${signing.messageHash}\``,
      "", "UTF-8 signed message", "", "\`\`\`text", signing.message, "\`\`\`",
    ] : []),
    "", "## Scope", "",
    "Diana's RPC supplies the chain history. This report describes the ledger and signature check.",
    limits, "",
  ].join("\n");
  const url = URL.createObjectURL(new Blob([report], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `shotlog-run-${runId}-verification.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function keyStatusText(key: { registered: boolean; algorithm: number; proven: boolean; bytes: number }) {
  return `registered ${key.registered}, algorithm ${key.algorithm}, possession proven ${key.proven}, ${key.bytes} bytes`;
}
