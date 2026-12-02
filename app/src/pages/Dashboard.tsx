import { useCallback, useState } from "react";
import { RunTable } from "../components/RunTable";
import { Fingerprint, IssueView, Link, useResource } from "../components/Ui";
import { client, recentPlans, recentRuns } from "../lib/chain";
import { EVM_CHAIN_ID, type Deployment } from "../lib/config";
import type { Wallet } from "../lib/qorex";

export function Dashboard({ deployment, wallet }: { deployment: Deployment | null; wallet: Wallet | null }) {
  const [refresh, setRefresh] = useState(0);
  const load = useCallback(async () => {
    if (await client.getChainId() !== EVM_CHAIN_ID) throw new Error("The RPC endpoint reported a network other than Diana.");
    return recentRuns(deployment!);
  }, [deployment, refresh]);
  const loadPlans = useCallback((signal: AbortSignal) => recentPlans(deployment!, undefined, signal), [deployment, refresh]);
  const records = useResource(deployment ? load : null);
  const plans = useResource(deployment ? loadPlans : null);

  return <main id="main-content" className="page dashboard-page">
    <div className="page-heading section-heading">
      <div><h1>Research dashboard</h1><p>Follow the submitted experiments and plan commitments on Diana.</p></div>
      <div className="actions"><Link className="button primary" href="/submit">Record a run</Link>
        {deployment && <button className="button secondary" type="button" onClick={() => setRefresh((value) => value + 1)}>Refresh</button>}</div>
    </div>
    {deployment ? <>
      <dl className="status-strip">
        <div><dt>Network</dt><dd>{records.status === "ready" ? "Diana reachable" : records.status === "error" ? "Diana unavailable" : "Checking Diana"}</dd></div>
        <div><dt>Run count</dt><dd>{records.status === "ready" ? records.value.latest.toString() : "Unavailable"}</dd></div>
        <div><dt>Wallet</dt><dd><Link href="/wallet">{wallet ? "QoreX connected" : "Connect QoreX"}</Link></dd></div>
        <div><dt>ShotLog contract</dt><dd><Fingerprint value={deployment.address} label="contract address" /></dd></div>
      </dl>
      <div className="form-stack">
        <section className="panel" aria-labelledby="recent-runs-title">
          <div className="panel-heading"><h2 id="recent-runs-title">Recent runs</h2><Link href="/history">Full history</Link></div>
          {records.status === "loading" && <div className="panel-body"><p role="status">Reading the ledger…</p></div>}
          {records.status === "error" && <div className="panel-body"><IssueView issue={records.issue} /></div>}
          {records.status === "ready" && <>
            {records.value.rows.length ? <RunTable rows={records.value.rows} label="Recent runs" /> :
              <div className="panel-body"><p>No experiments have been submitted.</p></div>}
            <div className="panel-body"><p className="caption">Counts at Diana block <code>{records.value.snapshot.toString()}</code>. Open a run to inspect its receipt and signature.</p></div>
          </>}
        </section>
        <section className="panel" aria-labelledby="recent-plans-title">
          <div className="panel-heading"><h2 id="recent-plans-title">Recent plan commitments</h2><Link href="/plan">Commit a plan</Link></div>
          <div className="panel-body">
            {plans.status === "loading" && <p role="status">Reading recent commitment blocks…</p>}
            {plans.status === "error" && (records.status === "error" ? <p>Recent commitments require access to the Diana RPC.</p> : <IssueView issue={plans.issue} />)}
            {plans.status === "ready" && (plans.value.length ? <ul className="evidence-list">{plans.value.map((hash) => <li key={hash}>
              <Fingerprint value={hash} label="plan fingerprint" /><Link href={`/plan/${hash}`}>Inspect commitment</Link>
            </li>)}</ul> : <p>No commitments were returned in the recent block window.</p>)}
          </div>
        </section>
      </div>
    </> : <p className="notice" role="status">The Diana deployment record is unavailable.</p>}
  </main>;
}
