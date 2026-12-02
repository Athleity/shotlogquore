import { useCallback, useState } from "react";
import { toQorAddress } from "@qorechain/evm/window";
import { zeroAddress, zeroHash } from "viem";
import runOneCounts from "../../../shotlog-hadamard-counts.json?raw";
import { PublicRunVerificationPanel } from "../components/PublicRunVerification";
import { ExplorerLink, Fingerprint, IssueView, Link, useResource } from "../components/Ui";
import type { ResultKind } from "../lib/canonical";
import { attestationPage, authorLink, readPlan, readRun, resolveRun, validRunLocator } from "../lib/chain";
import type { Deployment } from "../lib/config";
import { outcomes } from "../lib/message";
import type { Wallet } from "../lib/qorex";
import { Attestation } from "./Attestation";
import { RunFiles } from "./RunFiles";

export function Run({ deployment, locator, wallet, connect, verification = false }: {
  deployment: Deployment | null; locator: string; wallet: Wallet | null; connect: () => void; verification?: boolean;
}) {
  const [attempt, setAttempt] = useState(0);
  const valid = validRunLocator(locator);
  const load = useCallback(() => resolveRun(deployment!, locator), [deployment, locator, attempt]);
  const data = useResource(deployment && valid ? load : null);

  return <main id="main-content" className="page page-wide">
    <div className="page-heading">
      <Link className="back-link" href={verification ? "/verify" : "/history"}>{verification ? "Find another record" : "Run history"}</Link>
      <h1>{data.status === "ready" ? `${verification ? "Verify run" : "Run"} ${data.value.id}` : verification ? "Verify a record" : "Run record"}</h1>
      {data.status === "ready" && <>
        <p>{verification ? "Check public evidence and match any shared artifacts." : "Inspect the submitted experiment and its replication evidence."}</p>
        <div className="actions page-actions">
          {verification && <a className="button primary" href="#file-check-heading">Check my files</a>}
          <Link className="button secondary" href={verification ? `/run/${data.value.id}` : `/verify/${data.value.id}`}>
            {verification ? "Open run record" : "Verify this run"}</Link>
          <Link className="button quiet" href={`/compare?left=${data.value.id}`}>Compare this run</Link></div>
      </>}
    </div>
    {!valid && <IssueView issue={{ message: "Use a positive run ID or a full EVM transaction hash." }} />}
    {valid && !deployment && <p className="notice" role="status">Deployment on QoreChain diana is pending.</p>}
    {data.status === "loading" && <p className="notice" role="status">Looking up the run on diana…</p>}
    {data.status === "error" && <><IssueView issue={data.issue} /><button type="button" className="button secondary" onClick={() => setAttempt(attempt + 1)}>Try again</button></>}
    {data.status === "ready" && deployment && <RunRecord key={data.value.id.toString()} data={data.value} deployment={deployment}
      wallet={wallet} connect={connect} verification={verification} />}
  </main>;
}

function RunRecord({ data, deployment, wallet, connect, verification }: {
  data: Awaited<ReturnType<typeof resolveRun>>; deployment: Deployment; wallet: Wallet | null; connect: () => void; verification: boolean;
}) {
  const { id, transactionHash } = data;
  const publishedRunOne = !verification && id === 1n &&
    data.run.manifestHash === "0x19735362633b6bcee7f88809137454ca09d3aef0d2b3b06a4c92112bf41a2c83";
  const [resultFile, setResultFile] = useState<File | null>(() =>
    publishedRunOne ? new File([runOneCounts], "shotlog-hadamard-counts.json") : null);
  const [authenticatedKind, setAuthenticatedKind] = useState<ResultKind | null>(null);
  const [refresh, setRefresh] = useState(0);
  const loadFresh = useCallback(() => readRun(deployment, id), [deployment, id, refresh]);
  const fresh = useResource(refresh > 0 ? loadFresh : null);
  const run = fresh.status === "ready" ? fresh.value : data.run;
  const loadPlan = useCallback(() => readPlan(deployment, run.planHash), [deployment, run.planHash]);
  const plan = useResource(run.planHash !== zeroHash ? loadPlan : null);
  const loadLink = useCallback((signal: AbortSignal) => authorLink(deployment, id, run.author, signal), [deployment, id, run.author]);
  const authorHistory = useResource(loadLink);
  const date = new Date(Number(run.timestamp) * 1000);
  const timestamp = Number.isNaN(date.valueOf()) ? run.timestamp.toString() : date.toISOString().replace("T", " ").replace(".000Z", " UTC");
  const files = <RunFiles run={run} plan={plan}
    resultFile={resultFile} setResultFile={setResultFile} setAuthenticatedKind={setAuthenticatedKind} publishedRunOne={publishedRunOne} />;
  const proof = <PublicRunVerificationPanel deployment={deployment} record={data} counts={{ agrees: run.agrees, disagrees: run.disagrees }} />;

  return <div className="form-stack">
    {verification && <>{proof}{files}</>}
    <section className="panel" aria-labelledby="record-heading">
      <div className="panel-heading"><h2 id="record-heading">Ledger record</h2>
        <span className={`status-tag${run.outcome === 0 ? " success-tag" : ""}`}>{outcomes[run.outcome]}</span></div>
      <div className="panel-body">
        <dl className="metrics summary-metrics">
          <div><dt>Block</dt><dd>{run.blockNumber.toString()}</dd></div>
          <div><dt>Agree</dt><dd>{run.agrees}</dd></div>
          <div><dt>Disagree</dt><dd>{run.disagrees}</dd></div>
        </dl>
        {fresh.status === "loading" && <p className="caption" role="status">Refreshing attestation counts…</p>}
        {fresh.status === "error" && <div><IssueView issue={fresh.issue} /><button type="button" className="text-button" onClick={() => setRefresh(refresh + 1)}>Refresh counts</button></div>}
        <dl className="record-fields">
          <div><dt>Author</dt><dd><Fingerprint value={run.author} label="EVM author address" /><Fingerprint value={toQorAddress(run.author)} label="qor author address" /></dd></div>
          <div><dt>Recorded at</dt><dd>{timestamp}</dd></div>
          <div><dt>Manifest fingerprint</dt><dd><Fingerprint value={run.manifestHash} label="manifest fingerprint" /></dd></div>
          <div><dt>Result fingerprint</dt><dd>{run.resultHash === zeroHash ? "No result attached" : <Fingerprint value={run.resultHash} label="result fingerprint" />}</dd></div>
          <div><dt>Signing key fingerprint</dt><dd><Fingerprint value={run.keyHash} label="key fingerprint" /></dd></div>
          <div><dt>Plan commitment</dt><dd>{run.planHash === zeroHash ? "None" : <><Fingerprint value={run.planHash} label="committed plan" />
            <Link href={`/plan/${run.planHash}`}>Inspect plan</Link></>}</dd></div>
          <div><dt>Transaction</dt><dd>{transactionHash ? <><Fingerprint value={transactionHash} label="run transaction hash" /><ExplorerLink hash={transactionHash} /></> : "The event hash is unavailable."}</dd></div>
        </dl>
      </div>
    </section>
    {!verification && proof}
    <section className="panel" aria-labelledby="provenance-title">
      <div className="panel-heading"><h2 id="provenance-title">Provenance timeline</h2></div>
      <div className="panel-body">
        <ol className="provenance-list">
          {plan.status === "ready" && plan.value[0] !== zeroAddress && <li><strong>Plan commitment recorded</strong>
            <span>Block <code>{plan.value[1].toString()}</code>. File matching appears under Verify files.</span></li>}
          <li><strong>Run submitted</strong><span>Block <code>{run.blockNumber.toString()}</code> at {timestamp}.</span></li>
        </ol>
        <AttestationHistory key={refresh} deployment={deployment} id={id} start={run.blockNumber} count={run.agrees + run.disagrees} />
      </div>
    </section>
    <section className="panel" aria-labelledby="chain-heading">
      <div className="panel-heading"><h2 id="chain-heading">Author history</h2></div>
      <div className="panel-body">
        {run.prevHead !== zeroHash && <p className="caption">Previous head <Fingerprint value={run.prevHead} label="previous author head" /></p>}
        {authorHistory.status === "loading" && <p role="status">Checking the author’s submitted runs…</p>}
        {authorHistory.status === "error" && <IssueView issue={authorHistory.issue} />}
        {authorHistory.status === "ready" && <>
          {authorHistory.value.verified ? <p className="notice success">Submitted history matches the on-chain author head.</p> :
            <p className="notice error" role="alert">The retrieved history does not verify against the on-chain author head.</p>}
          {authorHistory.value.previous !== null ? <Link href={`/run/${authorHistory.value.previous}`}>Previous submitted run</Link> :
            authorHistory.value.verified && <p>This is the author’s first submitted run.</p>}
        </>}
        <p className="caption">Runs never submitted leave no trace.</p>
      </div>
    </section>
    {!verification && files}
    <Attestation deployment={deployment} id={id} author={run.author} outcome={run.outcome} resultHash={run.resultHash}
      wallet={wallet} connect={connect} onConfirmed={() => setRefresh((value) => value + 1)}
      original={resultFile} setOriginal={setResultFile} authenticatedKind={authenticatedKind} />
  </div>;
}

function AttestationHistory({ deployment, id, start, count }: { deployment: Deployment; id: bigint; start: bigint; count: number }) {
  const [through, setThrough] = useState<bigint>();
  const [retry, setRetry] = useState(0);
  const load = useCallback(() => attestationPage(deployment, id, start, through), [deployment, id, start, through, retry]);
  const page = useResource(count > 0 ? load : null);

  if (!count) return <p className="caption">No attestations are recorded for this run.</p>;
  if (page.status === "loading") return <p role="status">Reading attestation events…</p>;
  if (page.status === "error") return <div><IssueView issue={page.issue} />
    <button type="button" className="text-button" onClick={() => setRetry((value) => value + 1)}>Retry attestation history</button></div>;
  if (page.status !== "ready") return null;
  const { events, next } = page.value;
  return <div className="form-stack">
    {events.length ? <ol className="provenance-list attestation-events">{events.map((event) => <li key={`${event.transactionHash}:${event.logIndex}`}>
      <strong>Attestation recorded at block {event.blockNumber.toString()}</strong>
      <span>{event.args.agrees ? "Agreement" : "Disagreement"} from <Fingerprint value={event.args.attester} label="attester address" /></span>
      <span>Replica fingerprint <Fingerprint value={event.args.replicaResultHash} label="replica result" /></span>
      <ExplorerLink hash={event.transactionHash} />
    </li>)}</ol> : <p className="caption">No attestations in this block range.</p>}
    {(next !== null || through !== undefined) && <div className="actions">{next !== null &&
      <button className="button secondary" type="button" onClick={() => setThrough(next)}>Older events</button>}
      {through !== undefined && <button className="button quiet" type="button" onClick={() => setThrough(undefined)}>Latest events</button>}</div>}
  </div>;
}
