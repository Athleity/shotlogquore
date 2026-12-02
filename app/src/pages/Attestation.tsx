import { useCallback, useState } from "react";
import type { Address, Hex } from "viem";
import { Transaction } from "../components/Transaction";
import { FileInput, Fingerprint, IssueView, useResource } from "../components/Ui";
import { compareCounts } from "../lib/agreement";
import { parseCounts, readText, type ResultKind } from "../lib/canonical";
import { hasAttested } from "../lib/chain";
import type { Deployment } from "../lib/config";
import { hashJson, hashResult } from "../lib/hash";
import type { Action } from "../lib/message";
import type { Wallet } from "../lib/qorex";

const verdictHelp = {
  "Consistent": "The measured difference falls within the 99% sampling bound.",
  "Inconsistent": "The difference exceeds the sampling bound and the pooled chi-square p-value is below 0.01.",
  "Inconclusive": "The difference exceeds the sampling bound. The pooled chi-square comparison did not reach p < 0.01. More shots may help.",
  "Cannot certify": "The sampling bound covers the entire range of possible differences. More shots may narrow it.",
};

export function Attestation({ deployment, id, author, outcome, resultHash, wallet, connect, onConfirmed, original, setOriginal, authenticatedKind }: {
  deployment: Deployment; id: bigint; author: Address; outcome: number; resultHash: Hex; wallet: Wallet | null;
  connect: () => void; onConfirmed: () => void; original: File | null; setOriginal: (file: File | null) => void;
  authenticatedKind: ResultKind | null;
}) {
  const [replica, setReplica] = useState<File | null>(null);
  const [format, setFormat] = useState<"counts" | "probabilities">("counts");
  const [agrees, setAgrees] = useState<boolean | null>(null);
  const [action, setAction] = useState<Extract<Action, { kind: "attest" }> | null>(null);
  const [transactionBusy, setTransactionBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const kind = authenticatedKind === "counts" || authenticatedKind === "probabilities" ? authenticatedKind : format;
  const loadEligibility = useCallback(() => hasAttested(deployment, id, wallet!.address), [deployment, id, wallet, refresh]);
  const ownRun = wallet?.address.toLowerCase() === author.toLowerCase();
  const eligibility = useResource(outcome === 0 && wallet && !ownRun ? loadEligibility : null);
  const loadComparison = useCallback(async () => {
    const [first, second] = await Promise.all([readText(original!, "result"), readText(replica!, "result")]);
    const originalCounts = kind === "counts" ? parseCounts(first) : null;
    const checked = originalCounts ? hashJson(originalCounts) : hashResult(first, kind);
    if (checked !== resultHash) throw new Error("The original file fingerprint differs from the submitted result.");
    if (originalCounts) {
      const replicaCounts = parseCounts(second);
      return { replicaResultHash: hashJson(replicaCounts), suggestion: compareCounts(originalCounts, replicaCounts) };
    }
    return { replicaResultHash: hashResult(second, kind), suggestion: null };
  }, [original, replica, kind, resultHash]);
  const comparison = useResource(outcome === 0 && original && replica ? loadComparison : null);
  const eligible = wallet && eligibility.status === "ready" && !eligibility.value;
  const stats = comparison.status === "ready" ? comparison.value.suggestion : null;

  return <section className="panel" aria-labelledby="attestation-heading">
    <div className="panel-heading"><h2 id="attestation-heading">Attest to a replication</h2></div>
    <div className="panel-body form-stack">
      {outcome !== 0 ? <p>Attestations are available for completed runs.</p> : action ? <>
        <dl className="record-fields">
          <div><dt>Your verdict</dt><dd>{action.agrees ? "Agree" : "Disagree"}</dd></div>
          <div><dt>Replica fingerprint</dt><dd><Fingerprint value={action.replicaResultHash} label="replica result fingerprint" /></dd></div>
        </dl>
        <button type="button" className="text-button" disabled={transactionBusy} onClick={() => setAction(null)}>Edit comparison</button>
        <Transaction action={action} wallet={wallet} deployment={deployment} connect={connect} onBusyChange={setTransactionBusy}
          onConfirmed={() => { setRefresh((value) => value + 1); onConfirmed(); }} />
      </> : <>
        <p>Check the original result against the ledger, then compare it with output you measured in an independent rerun.</p>
        {!wallet && <p className="notice">You can compare files now. <button className="text-button" type="button" onClick={connect}>Connect QoreX</button> to record an attestation.</p>}
        {ownRun && <p className="notice">The run author cannot attest.</p>}
        {eligibility.status === "loading" && <p className="caption" role="status">Checking attestation eligibility…</p>}
        {eligibility.status === "error" && <IssueView issue={eligibility.issue} />}
        {eligibility.status === "ready" && eligibility.value && <p className="notice">This account already attested to the run.</p>}
        {!authenticatedKind && <label className="field"><span>Comparison format</span><select value={format} onChange={(event) => {
          setFormat(event.target.value === "probabilities" ? "probabilities" : "counts"); setAgrees(null);
        }}><option value="counts">Measured counts</option><option value="probabilities">Probabilities</option></select></label>}
        <FileInput label="Original result file" hint="The file that matches the submitted result, under 5 MB" file={original} onChange={(value) => { setOriginal(value); setAgrees(null); }} />
        <FileInput label="Replica result file" hint={kind === "counts" ? "Measured counts under 5 MB" : "Decimal-string probabilities under 5 MB"}
          file={replica} onChange={(value) => { setReplica(value); setAgrees(null); }} />
        {comparison.status === "loading" && <p role="status">Comparing results…</p>}
        {comparison.status === "error" && <IssueView issue={comparison.issue} />}
        {comparison.status === "ready" && <div className="comparison">
          <p className="caption">Original fingerprint matches the ledger.</p>
          {stats ? <>
            <h3>{stats.verdict}</h3><p>{verdictHelp[stats.verdict]}</p>
            <dl className="metrics">
              <div><dt>Total variation distance</dt><dd>{stats.tvd.toFixed(4)}</dd></div>
              <div><dt>99% sampling bound</dt><dd>{Number.isFinite(stats.bound) ? stats.bound.toFixed(4) : "Above 1"}</dd></div>
              <div><dt>Chi-square p-value</dt><dd>{stats.p === null ? "Unavailable" : stats.p < 0.001 ? stats.p.toExponential(2) : stats.p.toFixed(4)}</dd></div>
            </dl>
          </> : <p>A sampling comparison requires measured counts. Choose a verdict based on your review of the probabilities.</p>}
        </div>}
        <fieldset className="verdict-fields" disabled={!eligible || comparison.status !== "ready"}>
          <legend>Your replication verdict</legend>
          <label><input type="radio" name="verdict" checked={agrees === true} onChange={() => setAgrees(true)} /> Agree</label>
          <label><input type="radio" name="verdict" checked={agrees === false} onChange={() => setAgrees(false)} /> Disagree</label>
        </fieldset>
        <div className="actions"><button type="button" className="button primary" disabled={!eligible || agrees === null || comparison.status !== "ready"} onClick={() => {
          if (agrees !== null && comparison.status === "ready") setAction({ kind: "attest", runId: id, agrees, replicaResultHash: comparison.value.replicaResultHash });
        }}>Review attestation <span aria-hidden="true">→</span></button></div>
      </>}
    </div>
  </section>;
}
