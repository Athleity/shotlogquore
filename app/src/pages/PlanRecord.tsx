import { useCallback, useState } from "react";
import { zeroAddress, zeroHash } from "viem";
import { FileInput, Fingerprint, IssueView, Link, useResource } from "../components/Ui";
import { parseArtifactJson, readText } from "../lib/canonical";
import { readPlan } from "../lib/chain";
import { isHash, type Deployment } from "../lib/config";
import { hashJson } from "../lib/hash";

export function PlanRecord({ deployment, fingerprint }: { deployment: Deployment | null; fingerprint: string }) {
  const [file, setFile] = useState<File | null>(null);
  const valid = isHash(fingerprint) && fingerprint.toLowerCase() !== zeroHash;
  const load = useCallback(() => {
    if (!deployment || !isHash(fingerprint)) throw new Error("Enter a valid Diana plan fingerprint.");
    return readPlan(deployment, fingerprint);
  }, [deployment, fingerprint]);
  const plan = useResource(deployment && valid ? load : null);
  const loadDigest = useCallback(async () => hashJson(parseArtifactJson(await readText(file!, "plan"), "plan")), [file]);
  const digest = useResource(file ? loadDigest : null);
  const found = plan.status === "ready" && plan.value[0] !== zeroAddress;

  return <main id="main-content" className="page page-wide">
    <div className="page-heading"><Link className="back-link" href="/dashboard">Research dashboard</Link>
      <h1>Plan commitment</h1><p>Inspect the author and block recorded for a plan fingerprint.</p></div>
    {!valid && <IssueView issue={{ message: "Enter a nonzero 32-byte plan fingerprint." }} />}
    {valid && !deployment && <p className="notice" role="status">The Diana deployment record is unavailable.</p>}
    {plan.status === "loading" && <p role="status">Reading the plan commitment…</p>}
    {plan.status === "error" && <IssueView issue={plan.issue} />}
    {plan.status === "ready" && !found && <p className="notice" role="status">Diana has no commitment for this fingerprint.</p>}
    {plan.status === "ready" && found && <section className="panel" aria-labelledby="plan-information-title">
      <div className="panel-heading"><h2 id="plan-information-title">Commitment evidence</h2></div>
      <div className="panel-body">
        <dl className="record-fields">
          <div><dt>Fingerprint</dt><dd><Fingerprint value={fingerprint} label="plan fingerprint" /></dd></div>
          <div><dt>Author</dt><dd><Fingerprint value={plan.value[0]} label="plan author" /></dd></div>
          <div><dt>Committed block</dt><dd className="mono">{plan.value[1].toString()}</dd></div>
        </dl>
        <FileInput label="Canonical plan file" hint="JSON under 1 MB, checked in this browser." file={file} onChange={setFile} />
        {digest.status === "loading" && <p role="status">Checking the plan fingerprint…</p>}
        {digest.status === "error" && <IssueView issue={digest.issue} />}
        {digest.status === "ready" && <p className={`notice ${digest.value === fingerprint.toLowerCase() ? "success" : "error"}`} role="status">
          {digest.value === fingerprint.toLowerCase() ? "The plan file matches the recorded fingerprint." : "The plan file does not match the recorded fingerprint."}
        </p>}
        <p className="caption">The ledger block records when these settings were committed. Execution time and results require their own evidence.</p>
      </div>
    </section>}
  </main>;
}
