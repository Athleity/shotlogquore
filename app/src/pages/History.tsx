import { useCallback, useState, type FormEvent } from "react";
import { toEvmAddress } from "@qorechain/evm/window";
import { getAddress, isAddress, type Address } from "viem";
import { RunLookup } from "../components/RunLookup";
import { Fingerprint, IssueView, Link, useResource } from "../components/Ui";
import { historyPage, type HistoryCursor } from "../lib/chain";
import type { Deployment } from "../lib/config";
import { outcomes } from "../lib/message";

export function History({ deployment }: { deployment: Deployment | null }) {
  const [input, setInput] = useState("");
  const [author, setAuthor] = useState<Address>();
  const [invalid, setInvalid] = useState(false);
  const [trail, setTrail] = useState<(HistoryCursor | undefined)[]>([undefined]);
  const [refresh, setRefresh] = useState(0);
  const cursor = trail[trail.length - 1];
  const load = useCallback((signal: AbortSignal) => historyPage(deployment!, cursor, author, signal), [deployment, cursor, author, refresh]);
  const page = useResource(deployment ? load : null);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    try {
      const candidate = text.startsWith("qor1") ? toEvmAddress(text) : text;
      if (text && !isAddress(candidate, { strict: false })) throw new Error("Invalid address");
      setAuthor(text ? getAddress(candidate) : undefined);
      setTrail([undefined]);
      setRefresh(refresh + 1);
      setInvalid(false);
    } catch { setInvalid(true); }
  }

  return <main id="main-content" className="page">
    <div className="page-heading">
      <Link href="/" className="back-link">← Home</Link>
      <h1>Run history</h1>
      <p>Browse submitted experiments and their attestations on diana.</p>
    </div>
    <div className="form-stack">
      <section className="panel" aria-labelledby="lookup-heading">
        <div className="panel-heading"><h2 id="lookup-heading">Find a run</h2></div>
        <div className="panel-body"><RunLookup /></div>
      </section>
      <section className="panel history-panel" aria-labelledby="history-heading">
        <div className="panel-heading"><h2 id="history-heading">Submitted runs</h2>
          {deployment && <button className="text-button" type="button" onClick={() => { setTrail([undefined]); setRefresh(refresh + 1); }}>Refresh</button>}
        </div>
        {!deployment ? <div className="panel-body"><p role="status">Deployment on QoreChain diana is pending.</p></div> : <>
          <form className="panel-body history-filter" onSubmit={filter} noValidate>
            <label className="field" htmlFor="author-filter"><span>Filter by author</span></label>
            <div className="inline-form"><input id="author-filter" className="mono" value={input} spellCheck={false} autoComplete="off"
              aria-invalid={invalid || undefined} aria-describedby={invalid ? "author-filter-error" : undefined} placeholder="qor1… or 0x…"
              onChange={(event) => { setInput(event.target.value); setInvalid(false); }} />
              <button className="button secondary" type="submit">Apply</button>
              {author && <button className="button quiet" type="button" onClick={() => { setAuthor(undefined); setInput(""); setTrail([undefined]); setInvalid(false); }}>Clear</button>}
            </div>
            {invalid && <p id="author-filter-error" className="input-error" role="alert">Enter a valid qor1 or 0x address.</p>}
          </form>
          {page.status === "loading" && <div className="panel-body"><p role="status">Reading ledger events…</p></div>}
          {page.status === "error" && <div className="panel-body"><IssueView issue={page.issue} />
            <button className="button secondary" type="button" onClick={() => setRefresh(refresh + 1)}>Try again</button></div>}
          {page.status === "ready" && <>
            {page.value.rows.length ? <div className="table-scroll" tabIndex={0} role="region" aria-label="Submitted runs table">
              <table>
                <thead><tr><th scope="col">Run</th><th scope="col">Author</th><th scope="col">Outcome</th><th scope="col">Block</th>
                  <th scope="col">Agree</th><th scope="col">Disagree</th></tr></thead>
                <tbody>{page.value.rows.map((row) => <tr key={row.id.toString()}>
                  <th scope="row"><Link href={`/run/${row.id}`}>Run {row.id.toString()}</Link></th>
                  <td><Fingerprint value={row.author} label={`author of run ${row.id}`} /></td>
                  <td><span className={`status-tag${row.outcome === 0 ? " success-tag" : ""}`}>{outcomes[row.outcome]}</span></td>
                  <td className="mono">{row.block.toString()}</td><td className="mono">{row.agrees}</td><td className="mono">{row.disagrees}</td>
                </tr>)}</tbody>
              </table>
            </div> : <div className="panel-body"><p role="status">{page.value.next !== null ? "No runs in this block range." : author ? "No runs found for this author in this range." : trail.length === 1 ? "No runs yet." : "No runs in this block range."}</p></div>}
            {(trail.length > 1 || page.value.next !== null) && <div className="panel-body pager">
              <button className="button secondary" type="button" disabled={trail.length === 1} onClick={() => setTrail(trail.slice(0, -1))}>← Newer</button>
              <button className="button secondary" type="button" disabled={page.value.next === null} onClick={() => {
                if (page.value.next) setTrail([...trail, page.value.next]);
              }}>{page.value.rows.length ? "Older" : "Search earlier blocks"} →</button>
            </div>}
          </>}
        </>}
      </section>
    </div>
  </main>;
}
