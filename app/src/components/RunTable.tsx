import type { HistoryRow } from "../lib/chain";
import { outcomes } from "../lib/message";
import { Fingerprint, Link } from "./Ui";

export function RunTable({ rows, label }: { rows: HistoryRow[]; label: string }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
    <table>
      <thead><tr><th scope="col">Run</th><th scope="col">Author</th><th scope="col">Outcome</th><th scope="col">Block</th>
        <th scope="col" className="numeric">Agree</th><th scope="col" className="numeric">Disagree</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id.toString()}>
        <th scope="row"><Link href={`/run/${row.id}`}>Run {row.id.toString()}</Link></th>
        <td><Fingerprint value={row.author} label={`author of run ${row.id}`} /></td>
        <td><span className={`status-tag${row.outcome === 0 ? " success-tag" : ""}`}>{outcomes[row.outcome]}</span></td>
        <td className="mono">{row.block.toString()}</td><td className="mono numeric">{row.agrees}</td><td className="mono numeric">{row.disagrees}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
