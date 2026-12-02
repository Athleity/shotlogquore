import { Fragment, useId, useMemo, useState } from "react";
import { parseCircuitDiagram, summarizeCounts, type CircuitDiagram, type CircuitOperation } from "../lib/scientificEvidence";
import "./scientificEvidence.css";

type ScientificEvidenceProps = {
  circuitText?: string | null;
  countsText?: string | null;
  declaredShots?: number | null;
  backend?: string | null;
};

type Evidence<T> = { state: "empty" } | { state: "ready"; data: T } | { state: "unavailable"; reason: string };
type CountsSummary = ReturnType<typeof summarizeCounts>;

const integer = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });
const rowsPerPage = 24;

function parseEvidence<T>(text: string | null | undefined, parse: (source: string) => T): Evidence<T> {
  if (text === null || text === undefined) return { state: "empty" };
  try { return { state: "ready", data: parse(text) }; }
  catch (error) {
    return { state: "unavailable", reason: error instanceof Error ? error.message : "Check the file format and try again." };
  }
}

function CircuitSymbol({ operation, column }: { operation: CircuitOperation; column: number }) {
  const [first, second] = operation.qubits;
  if (second !== undefined) {
    const top = Math.min(first, second) + 1;
    const height = Math.abs(first - second) + 1;
    return <>
      <span className="science-evidence__connector" style={{ gridColumn: column, gridRow: `${top} / span ${height}` }} />
      <span className="science-evidence__control" style={{ gridColumn: column, gridRow: first + 1 }} />
      <span className={`science-evidence__gate${operation.gate === "cx" ? " science-evidence__target" : ""}`}
        style={{ gridColumn: column, gridRow: second + 1 }}>{operation.gate === "cx" ? "+" : "Z"}</span>
    </>;
  }
  return <span className="science-evidence__gate" style={{ gridColumn: column, gridRow: first + 1 }}>
    {operation.bit ? "M" : operation.gate.toUpperCase()}
    {operation.bit && <small>{operation.bit}</small>}
  </span>;
}

function CircuitPreview({ diagram }: { diagram: CircuitDiagram }) {
  const operationCount = diagram.columns.reduce((total, column) => total + column.length, 0);
  return <>
    <dl className="science-evidence__facts">
      <div><dt>Qubits</dt><dd>{diagram.qubits.length}</dd></div>
      <div><dt>Operations</dt><dd>{operationCount}</dd></div>
      <div><dt>Source depth</dt><dd>{diagram.depth}</dd></div>
    </dl>
    <figure className="science-evidence__figure">
      <div className="science-evidence__scroll" role="region" aria-label="Scrollable circuit diagram" tabIndex={0}>
        <div className="science-evidence__diagram" aria-hidden="true"
          style={{ gridTemplateColumns: `max-content repeat(${Math.max(1, diagram.columns.length)}, minmax(2.9rem, 1fr))` }}>
          {diagram.qubits.map((qubit, index) => <Fragment key={qubit}>
            <code className="science-evidence__wire-label" style={{ gridRow: index + 1 }}>{qubit}</code>
            <span className="science-evidence__wire" style={{ gridRow: index + 1 }} />
          </Fragment>)}
          {diagram.columns.map((column, columnIndex) => column.map((operation) => <CircuitSymbol key={`${columnIndex}-${operation.qubits[0]}`}
            operation={operation} column={columnIndex + 2} />))}
        </div>
      </div>
      <figcaption>Columns follow source order. Depth includes measurements and groups operations on separate qubits and classical targets.</figcaption>
    </figure>
    {operationCount > 0 && <details className="science-evidence__operations">
      <summary>Circuit operations</summary>
      <div className="science-evidence__scroll" role="region" aria-label="Scrollable circuit operations" tabIndex={0}>
        <table className="science-evidence__table" aria-label="Circuit operations in source order">
          <thead><tr><th scope="col">Step</th><th scope="col">Operation</th><th scope="col">Qubits</th><th scope="col">Layer</th></tr></thead>
          <tbody>{diagram.columns.map((column, columnIndex) => column.map((operation) => <tr key={`${columnIndex}-${operation.qubits[0]}`}>
            <td>{columnIndex + 1}</td>
            <td><code>{operation.bit ? `measure → ${operation.bit}` : operation.parameter
              ? `${operation.gate}(${operation.parameter})` : operation.gate}</code></td>
            <td><code>{operation.qubits.map((qubit) => diagram.qubits[qubit]).join(", ")}</code></td>
            <td>{operation.layer}</td>
          </tr>))}</tbody>
        </table>
      </div>
    </details>}
  </>;
}

function probabilityLabel(probability: number | null) {
  if (probability === null) return "Unavailable";
  if (probability > 0 && probability < 0.0001) return "<0.01%";
  if (probability > 0.9999 && probability < 1) return ">99.99%";
  return percent.format(probability);
}

function Distribution({ summary, declaredShots, backend }: {
  summary: CountsSummary;
  declaredShots?: number | null;
  backend?: string | null;
}) {
  const [selection, setSelection] = useState<{ summary: CountsSummary; page: number }>({ summary, page: 0 });
  const page = selection.summary === summary ? selection.page : 0;
  const start = page * rowsPerPage;
  const end = Math.min(start + rowsPerPage, summary.rows.length);
  const declared = Number.isSafeInteger(declaredShots) && (declaredShots ?? 0) > 0 ? declaredShots : null;
  const backendName = backend?.trim();
  return <>
    <dl className="science-evidence__facts">
      <div><dt>Shots in counts file</dt><dd>{integer.format(summary.total)}</dd></div>
      <div><dt>Declared shots</dt><dd>{declared ? integer.format(declared) : "Unavailable"}</dd></div>
      {backendName && <div className="science-evidence__backend"><dt>Backend</dt><dd>{backendName}</dd></div>}
    </dl>
    {declared && declared !== summary.total && <p className="science-evidence__warning"><strong>Shot count mismatch.</strong> The file total differs from the declared shots.</p>}
    <p className="science-evidence__note">{summary.total > 0 ? "Probabilities use the counts file total." : "Probability estimates require a positive shot count."}</p>
    <table className="science-evidence__table science-evidence__distribution" aria-label="Measurement counts and probabilities">
      <thead><tr><th scope="col">Bitstring</th><th scope="col">Count</th><th scope="col">Probability</th></tr></thead>
      <tbody>{summary.rows.slice(start, end).map(({ bitstring, count, probability }) => <tr key={bitstring}>
        <th scope="row"><code>{bitstring}</code></th>
        <td>{integer.format(count)}</td>
        <td><div className="science-evidence__probability">
          {probability !== null && <span className="science-evidence__track" aria-hidden="true">
            <span style={{ width: `${probability * 100}%` }} />
          </span>}
          <span>{probabilityLabel(probability)}</span>
        </div></td>
      </tr>)}</tbody>
    </table>
    {summary.rows.length > rowsPerPage && <div className="science-evidence__pagination">
      <p aria-live="polite">Outcomes {integer.format(start + 1)} to {integer.format(end)} of {integer.format(summary.rows.length)}</p>
      <div>
        <button type="button" disabled={page === 0} onClick={() => setSelection({ summary, page: page - 1 })}>Previous</button>
        <button type="button" disabled={end === summary.rows.length} onClick={() => setSelection({ summary, page: page + 1 })}>Next</button>
      </div>
    </div>}
  </>;
}

export function ScientificEvidence({ circuitText, countsText, declaredShots, backend }: ScientificEvidenceProps) {
  const circuitHeading = useId();
  const countsHeading = useId();
  const circuit = useMemo(() => parseEvidence(circuitText, parseCircuitDiagram), [circuitText]);
  const counts = useMemo(() => parseEvidence(countsText, summarizeCounts), [countsText]);

  return <div className="science-evidence">
    <section className="science-evidence__sheet" aria-labelledby={circuitHeading}>
      <h3 id={circuitHeading}>Circuit preview</h3>
      {circuit.state === "empty" && <p className="science-evidence__note">Choose an OpenQASM 2.0 circuit file to view its gates and measurements.</p>}
      {circuit.state === "unavailable" && <p className="science-evidence__note"><strong>Circuit preview unavailable.</strong> {circuit.reason}</p>}
      {circuit.state === "ready" && <CircuitPreview diagram={circuit.data} />}
    </section>
    <section className="science-evidence__sheet" aria-labelledby={countsHeading}>
      <h3 id={countsHeading}>Measurement distribution</h3>
      {counts.state === "empty" && <p className="science-evidence__note">Choose a counts JSON file to view the measurement distribution.</p>}
      {counts.state === "unavailable" && <p className="science-evidence__note"><strong>Measurement distribution unavailable.</strong> {counts.reason}</p>}
      {counts.state === "ready" && <Distribution summary={counts.data} declaredShots={declaredShots} backend={backend} />}
    </section>
  </div>;
}
