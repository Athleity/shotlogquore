import { useCallback, useId, useMemo, useState, type FormEvent } from "react";
import { zeroHash } from "viem";
import { FileInput, IssueView, Link, useResource } from "../components/Ui";
import { compareCounts } from "../lib/agreement";
import { parseCounts, readText, type Counts } from "../lib/canonical";
import { resolveRun, validRunLocator } from "../lib/chain";
import type { Deployment } from "../lib/config";
import { explain, type Issue } from "../lib/errors";
import { hashJson } from "../lib/hash";

type RunRecord = Awaited<ReturnType<typeof resolveRun>>;
const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 2 });
const MAX_DISPLAYED_OUTCOMES = 40;

function CompareRunFiles({ record, label, file, setFile }: {
  record: RunRecord; label: string; file: File | null; setFile: (file: File | null) => void;
}) {
  const hasCounts = record.run.outcome === 0 && record.run.resultHash !== zeroHash;
  return <section className="panel" aria-label={label}>
    <div className="panel-heading"><h2>{label}</h2><Link href={`/run/${record.id}`}>Run {record.id.toString()}</Link></div>
    <div className="panel-body">
      {hasCounts ? <FileInput label={`${label} counts`} hint="JSON under 5 MB. The fingerprint must match the run." file={file} onChange={setFile} /> :
        <p>This run lacks a completed result to compare.</p>}
    </div>
  </section>;
}

async function verifiedCounts(file: File, record: RunRecord) {
  const counts = parseCounts(await readText(file, "result"));
  if (hashJson(counts) !== record.run.resultHash.toLowerCase()) {
    throw new Error(`The counts fingerprint does not match Run ${record.id}. Select that run’s result file.`);
  }
  return counts;
}

function Distributions({ original, reproduction, result, sameFingerprint }: {
  original: Counts; reproduction: Counts; result: ReturnType<typeof compareCounts>; sameFingerprint: boolean;
}) {
  const outcomes = [...new Set([...Object.keys(original), ...Object.keys(reproduction)])].sort();
  return <section className="panel" aria-labelledby="distribution-title">
    <div className="panel-heading"><h2 id="distribution-title">Measured distributions</h2></div>
    <div className="panel-body">
      <p>Both result fingerprints match their ledger records. Shown probabilities use the observed counts.</p>
      {sameFingerprint && <p className="notice">Both runs point to the same result fingerprint. These records share a result, so the chart cannot establish an independent execution.</p>}
      <dl className="status-strip comparison-stats">
        <div><dt>Original shots</dt><dd>{result.originalShots.toLocaleString()}</dd></div>
        <div><dt>Comparison shots</dt><dd>{result.replicaShots.toLocaleString()}</dd></div>
        <div><dt>Total variation distance</dt><dd>{percent.format(result.tvd)}</dd></div>
        <div><dt>99% sampling bound</dt><dd>{Number.isFinite(result.bound) ? percent.format(result.bound) : "Unavailable"}</dd></div>
      </dl>
      <p>Sampling comparison <strong>{result.verdict}</strong>{result.p !== null && <>. Pooled chi-square <span className="mono">p = {result.p.toPrecision(3)}</span></>}.</p>
      <p className="caption">The sampling model assumes comparable measurement bitstrings and independent shots. The test compares distributions. Execution and equipment claims require separate evidence.</p>
    </div>
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Probability comparison">
      <table>
        <thead><tr><th scope="col">Bitstring</th><th scope="col" className="numeric">Original counts</th><th scope="col" className="numeric">Original</th>
          <th scope="col" className="numeric">Comparison counts</th><th scope="col" className="numeric">Comparison</th><th scope="col" className="numeric">Difference</th></tr></thead>
        <tbody>{outcomes.slice(0, MAX_DISPLAYED_OUTCOMES).map((bits) => {
          const a = (original[bits] ?? 0) / result.originalShots;
          const b = (reproduction[bits] ?? 0) / result.replicaShots;
          return <tr key={bits}><th scope="row" className="mono">{bits}</th><td className="numeric">{original[bits] ?? 0}</td>
            <td className="numeric">{percent.format(a)}</td><td className="numeric">{reproduction[bits] ?? 0}</td>
            <td className="numeric">{percent.format(b)}</td><td className="numeric">{((b - a) * 100).toFixed(2)} pp</td></tr>;
        })}</tbody>
      </table>
    </div>
    {outcomes.length > MAX_DISPLAYED_OUTCOMES && <div className="panel-body"><p className="caption">The table shows the first {MAX_DISPLAYED_OUTCOMES} bitstrings. The calculations include all {outcomes.length}.</p></div>}
  </section>;
}

export function Compare({ deployment }: { deployment: Deployment | null }) {
  const descriptionId = useId();
  const [left, setLeft] = useState(() => typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("left") ?? "");
  const [right, setRight] = useState("");
  const [query, setQuery] = useState<{ left: string; right: string } | null>(null);
  const [leftFile, setLeftFile] = useState<File | null>(null);
  const [rightFile, setRightFile] = useState<File | null>(null);
  const [issue, setIssue] = useState<Issue | null>(null);
  const loadRuns = useCallback(async () => {
    const records = await Promise.all([resolveRun(deployment!, query!.left), resolveRun(deployment!, query!.right)]);
    if (records[0].id === records[1].id) throw new Error("Choose two distinct Diana runs.");
    return records;
  }, [deployment, query]);
  const records = useResource(query && deployment ? loadRuns : null);
  const pair = records.status === "ready" ? records.value : null;
  const loadLeft = useCallback(() => verifiedCounts(leftFile!, pair![0]), [leftFile, pair]);
  const loadRight = useCallback(() => verifiedCounts(rightFile!, pair![1]), [rightFile, pair]);
  const original = useResource(pair && leftFile ? loadLeft : null);
  const compared = useResource(pair && rightFile ? loadRight : null);

  function findRuns(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const first = left.trim().toLowerCase();
    const second = right.trim().toLowerCase();
    if (!validRunLocator(first) || !validRunLocator(second) || first === second) {
      setIssue({ message: "Enter two distinct positive run IDs or complete EVM transaction hashes." });
      return;
    }
    setIssue(null);
    setLeftFile(null);
    setRightFile(null);
    setQuery({ left: first, right: second });
  }

  const analysis = useMemo(() => {
    if (original.status !== "ready" || compared.status !== "ready") return null;
    try { return compareCounts(original.value, compared.value); }
    catch (error) { return explain(error); }
  }, [original, compared]);

  return <main id="main-content" className="page">
    <div className="page-heading"><h1>Compare experiments</h1>
      <p>Check two recorded result files and compare their observed distributions.</p></div>
    <div className="form-stack">
      <section className="panel" aria-labelledby="comparison-lookup-title">
        <div className="panel-heading"><h2 id="comparison-lookup-title">Choose two runs</h2></div>
        <form className="panel-body form-stack" onSubmit={findRuns} noValidate>
          <p id={descriptionId} className="caption">Enter a run ID or transaction hash from Diana.</p>
          <div className="fields">
            <label className="field"><span>Original run</span><input className="mono" value={left} onChange={(event) => setLeft(event.target.value)} aria-describedby={descriptionId} spellCheck={false} /></label>
            <label className="field"><span>Comparison run</span><input className="mono" value={right} onChange={(event) => setRight(event.target.value)} aria-describedby={descriptionId} spellCheck={false} /></label>
          </div>
          {issue && <IssueView issue={issue} />}
          <div className="actions"><button className="button primary" type="submit" disabled={!deployment || records.status === "loading"}>Load runs</button></div>
        </form>
      </section>
      {!deployment && <p className="notice" role="status">The Diana deployment record is unavailable.</p>}
      {records.status === "loading" && <p role="status">Looking up both runs on Diana…</p>}
      {records.status === "error" && <IssueView issue={records.issue} />}
      {pair && <>
        <div className="comparison-grid">
          <CompareRunFiles record={pair[0]} label="Original" file={leftFile} setFile={setLeftFile} />
          <CompareRunFiles record={pair[1]} label="Comparison" file={rightFile} setFile={setRightFile} />
        </div>
        {original.status === "loading" || compared.status === "loading" ? <p role="status">Checking result fingerprints…</p> : null}
        {original.status === "error" && <IssueView issue={original.issue} />}
        {compared.status === "error" && <IssueView issue={compared.issue} />}
        {analysis && "message" in analysis && <IssueView issue={analysis} />}
        {original.status === "ready" && compared.status === "ready" && analysis && "tvd" in analysis &&
          <Distributions original={original.value} reproduction={compared.value} result={analysis}
            sameFingerprint={pair[0].run.resultHash === pair[1].run.resultHash} />}
      </>}
    </div>
  </main>;
}
