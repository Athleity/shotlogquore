import type { HistoryRow } from "../lib/chain";
import { outcomes } from "../lib/message";
import { Fingerprint, Link } from "./Ui";

export function RunTable({ rows, label }: { rows: HistoryRow[]; label: string }) {
  return <div className="table-scroll run-table-scroll" tabIndex={0} role="region" aria-label={label}>
    <table className="run-table" role="table">
      <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Run</th><th scope="col" role="columnheader">Author</th>
        <th scope="col" role="columnheader">Outcome</th><th scope="col" role="columnheader">Block</th>
        <th scope="col" role="columnheader" className="numeric">Agree</th><th scope="col" role="columnheader" className="numeric">Disagree</th></tr></thead>
      <tbody role="rowgroup">{rows.map((row) => <tr role="row" key={row.id.toString()}>
        <th scope="row" role="rowheader" className="run-table-id"><Link href={`/run/${row.id}`}>Run {row.id.toString()}</Link></th>
        <td role="cell" className="run-table-author"><span className="run-table-label" aria-hidden="true">Author</span>
          <Fingerprint value={row.author} label={`author of run ${row.id}`} /></td>
        <td role="cell" className="run-table-outcome"><span className={`status-tag${row.outcome === 0 ? " success-tag" : ""}`}>{outcomes[row.outcome]}</span></td>
        <td role="cell" className="run-table-block"><span className="run-table-label" aria-hidden="true">Block</span><span className="mono">{row.block.toString()}</span></td>
        <td role="cell" className="run-table-agree numeric"><span className="run-table-label" aria-hidden="true">Agree</span><span className="mono">{row.agrees}</span></td>
        <td role="cell" className="run-table-disagree numeric"><span className="run-table-label" aria-hidden="true">Disagree</span><span className="mono">{row.disagrees}</span></td>
      </tr>)}</tbody>
    </table>
  </div>;
}
