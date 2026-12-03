import { useCallback, useState } from "react";
import { zeroHash, type Hex } from "viem";
import runOneManifest from "../../../shotlog-hadamard-manifest.json?raw";
import runOneCircuit from "../../../shotlog-hadamard.qasm?raw";
import { ScientificEvidence } from "../components/ScientificEvidence";
import { FileInput, Fingerprint, IssueView, useResource, type Resource } from "../components/Ui";
import { canonicalCircuit, checkArtifactText, readText, type ResultKind } from "../lib/canonical";
import { explain, type Issue } from "../lib/errors";
import { hashResult, hashText } from "../lib/hash";
import { inspectManifest } from "../lib/manifest";
import { checkPlanLinkage, type PlanCommitment, type PlanRun } from "../lib/planLinkage";

export function HashCheck({ label, digest, expected }: { label: string; digest: Resource<Hex>; expected: Hex | null }) {
  return <div className="file-check">
    <div className="file-check-title"><h3>{label}</h3>
      {digest.status === "ready" && <span className={`status-tag${expected && digest.value === expected ? " success-tag" : expected ? " mismatch-tag" : ""}`}>
        {expected ? digest.value === expected ? "Match" : "Mismatch" : "Reference needed"}
      </span>}
    </div>
    {digest.status === "idle" && <p className="caption">Waiting for a file.</p>}
    {digest.status === "loading" && <p className="caption" role="status">Computing fingerprint…</p>}
    {digest.status === "error" && <IssueView issue={digest.issue} />}
    {digest.status === "ready" && <dl className="record-fields compact">
      <div><dt>Selected file</dt><dd><Fingerprint value={digest.value} label={`selected ${label.toLowerCase()} hash`} /></dd></div>
      {expected && <div><dt>Expected</dt><dd><Fingerprint value={expected} label={`expected ${label.toLowerCase()} hash`} /></dd></div>}
    </dl>}
  </div>;
}

const planMessages = {
  "plan-lookup": "The chain lookup is unavailable. Reload the run to try again.",
  "plan-not-found": "The chain returned no commitment for this fingerprint.",
  "plan-author": "The commitment belongs to a different account than the run author.",
  "plan-block": "The commitment block is the same as or later than the submission block.",
  "manifest-needed": "Check the original manifest to verify the circuit and planned settings.",
  "manifest-fingerprint": "The supplied manifest fingerprint differs from the ledger entry.",
  "manifest-plan-fields": "The verified manifest has missing or invalid version 1 plan fields.",
  "plan-fingerprint": "The circuit or planned settings in the verified manifest differ from the commitment.",
};

function PlanCheck({ run, plan, manifest }: {
  run: PlanRun; plan: Resource<PlanCommitment>; manifest: ReturnType<typeof inspectManifest> | null;
}) {
  const linkage = checkPlanLinkage(run, plan.status === "ready" ? plan.value : null, manifest);
  if (linkage.status === "none") return null;
  const loading = plan.status === "loading";
  const verified = linkage.status === "verified";
  const mismatch = linkage.status === "mismatch";
  const status = loading ? "Checking" : verified ? "Verified" : mismatch ? "Mismatch" : "Unavailable";
  return <div className="file-check" aria-live="polite">
    <div className="file-check-title"><h3>Plan linkage</h3>
      <span className={`status-tag${verified ? " success-tag" : mismatch ? " mismatch-tag" : ""}`}>{status}</span>
    </div>
    <p>{loading ? "Looking up the referenced commitment on diana…" : verified
      ? "The commitment matches the circuit fingerprint and planned settings in the verified manifest."
      : planMessages[linkage.reason]}</p>
    {"timing" in linkage && <p className="caption">Committed at block {linkage.timing.block.toString()}, {linkage.timing.blocksBeforeSubmission.toString()}
      {linkage.timing.blocksBeforeSubmission === 1n ? " block" : " blocks"} before this run was submitted.</p>}
    {"projectedPlanHash" in linkage && <p className="caption">Manifest’s plan fingerprint <Fingerprint value={linkage.projectedPlanHash} label="manifest plan fingerprint" /></p>}
    <p className="caption">This check compares ledger records and fingerprints. Claims about execution and reproducibility require independent evidence.</p>
  </div>;
}

export function RunFiles({ run, plan, resultFile, setResultFile, setAuthenticatedKind, publishedRunOne }: {
  run: PlanRun & { resultHash: Hex; outcome: number }; plan: Resource<PlanCommitment>; resultFile: File | null;
  setResultFile: (file: File | null) => void; setAuthenticatedKind: (kind: ResultKind | null) => void;
  publishedRunOne: boolean;
}) {
  const { manifestHash, resultHash, outcome } = run;
  const [circuit, setCircuit] = useState<File | null>(() =>
    publishedRunOne ? new File([runOneCircuit], "shotlog-hadamard.qasm") : null);
  const [manifest, setManifest] = useState<File | null>(() =>
    publishedRunOne ? new File([runOneManifest], "shotlog-hadamard-manifest.json") : null);
  const [pasted, setPasted] = useState("");
  const [manifestText, setManifestText] = useState("");
  const [pasteIssue, setPasteIssue] = useState<Issue | null>(null);
  const [selectedKind, setSelectedKind] = useState<ResultKind>("counts");
  const loadManifest = useCallback(async (signal: AbortSignal) => {
    const material = inspectManifest(manifest ? await readText(manifest, "manifest") : manifestText);
    if (!signal.aborted) setAuthenticatedKind(material.hash === manifestHash && material.resultHash === resultHash ? material.kind : null);
    return material;
  }, [manifest, manifestText, manifestHash, resultHash, setAuthenticatedKind]);
  const manifestState = useResource(manifest || manifestText ? loadManifest : null);
  const material = manifestState.status === "ready" ? manifestState.value : null;
  const verified = material?.hash === manifestHash;
  const verifiedResult = verified && material.resultHash === resultHash;
  const kind = verifiedResult ? material.kind : selectedKind;
  const loadCircuit = useCallback(async () => {
    const text = await readText(circuit!, "circuit");
    return { text, hash: hashText(canonicalCircuit(text)) };
  }, [circuit]);
  const loadResult = useCallback(async () => {
    const text = await readText(resultFile!, "result");
    return { text, hash: hashResult(text, kind) };
  }, [resultFile, kind]);
  const circuitData = useResource(circuit ? loadCircuit : null);
  const resultData = useResource(resultFile && resultHash !== zeroHash ? loadResult : null);
  const circuitDigest = artifactDigest(circuitData);
  const resultDigest = artifactDigest(resultData);
  const manifestDigest: Resource<Hex> = manifestState.status === "ready"
    ? { status: "ready", value: manifestState.value.hash } : manifestState;
  const verifiedCircuit = verified && circuitData.status === "ready" && material.circuitHash === circuitData.value.hash;
  const verifiedCounts = kind === "counts" && resultData.status === "ready" && resultHash === resultData.value.hash;
  const metadata = verifiedResult ? material.manifest : null;
  const backend = metadata?.backend;
  const backendName = backend && typeof backend === "object" && "name" in backend && typeof backend.name === "string" ? backend.name : null;
  const declaredShots = typeof metadata?.shots === "number" && metadata.shots > 0 ? metadata.shots : null;

  function updatePasted(value: string) {
    try {
      if (value) checkArtifactText(value, "manifest");
      setPasted(value);
      setPasteIssue(null);
    } catch (error) { setPasteIssue(explain(error)); }
  }

  return <section className="panel" aria-labelledby="file-check-heading">
    <div className="panel-heading"><h2 id="file-check-heading" tabIndex={-1}>Verify files</h2><span className="caption">Local file check</span></div>
    <div className="panel-body form-stack">
      {publishedRunOne && <p className="caption">The published Run 1 files document a classical sampling demo. A Node.js 50/50 sampler generated the 1,000 samples. The manifest was reconstructed from the published files and metadata.</p>}
      <div>
        <FileInput label="Manifest file" hint="Version 1 manifest JSON under 1 MB" file={manifest} onChange={(file) => {
          setAuthenticatedKind(null); setManifest(file); setManifestText(""); setPasteIssue(null);
        }} />
        <details className="form-details"><summary>Paste manifest JSON</summary>
          <label className="field"><span>Manifest JSON under 1 MB</span><textarea className="mono" rows={4} value={pasted}
            aria-invalid={Boolean(pasteIssue) || undefined} onChange={(event) => updatePasted(event.target.value)} /></label>
          {pasteIssue && <IssueView issue={pasteIssue} />}
          <button className="button secondary" type="button" disabled={!pasted || Boolean(pasteIssue)} onClick={() => {
            setAuthenticatedKind(null); setManifest(null); setManifestText(pasted);
          }}>Check pasted manifest</button>
        </details>
        <HashCheck label="Manifest" digest={manifestDigest} expected={manifestHash} />
        {verified && material.resultHash !== resultHash && <p className="notice error" role="alert">The signed manifest refers to a different result fingerprint.</p>}
        {verified && <details className="form-details"><summary>Verified manifest fields</summary><pre>{material.json}</pre></details>}
      </div>
      <PlanCheck run={run} plan={plan} manifest={material} />
      <div>
        <FileInput label="Circuit file" hint="UTF-8 circuit text under 1 MB" file={circuit} onChange={setCircuit} />
        <HashCheck label="Circuit" digest={circuitDigest} expected={verified ? material.circuitHash : null} />
        {!verified && <p className="caption">Check the shared manifest to obtain the committed circuit fingerprint.</p>}
      </div>
      {resultHash === zeroHash ? <p className="notice">This run has no result fingerprint.</p> : <div>
        {!verifiedResult && <label className="field"><span>Result format</span><select value={selectedKind} onChange={(event) => setSelectedKind(event.target.value as ResultKind)}>
          <option value="counts">Measured counts</option><option value="probabilities">Probabilities</option>
          {outcome !== 0 && <option value="error-log">Error log</option>}
        </select></label>}
        <FileInput label="Original result file" hint={kind === "error-log" ? "UTF-8 log text under 5 MB" : kind === "counts" ? "JSON bitstrings and counts under 5 MB" : "JSON bitstrings and decimal strings under 5 MB"}
          file={resultFile} onChange={setResultFile} />
        <HashCheck label="Result" digest={resultDigest} expected={resultHash} />
      </div>}
      {(verifiedCircuit || verifiedCounts) && <ScientificEvidence circuitText={verifiedCircuit ? circuitData.value.text : null}
        countsText={verifiedCounts ? resultData.value.text : null} declaredShots={declaredShots} backend={backendName} />}
    </div>
  </section>;
}

function artifactDigest(artifact: Resource<{ hash: Hex }>): Resource<Hex> {
  return artifact.status === "ready" ? { status: "ready", value: artifact.value.hash } : artifact;
}
