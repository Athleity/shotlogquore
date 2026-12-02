import circuit from "../../../examples/bell-state/circuit.qasm?raw";
import counts from "../../../examples/bell-state/counts.json?raw";
import provenance from "../../../examples/bell-state/provenance.json";
import { ScientificEvidence } from "../components/ScientificEvidence";
import { External, Link } from "../components/Ui";

export function BellExample() {
  return <main id="main-content" className="page page-wide">
    <div className="page-heading"><Link className="back-link" href="/about">About and help</Link>
      <h1>Bell-state simulator</h1><p>A reproducible local state-vector run with a real OpenQASM circuit and saved measurements.</p></div>
    <div className="form-stack">
      <dl className="status-strip">
        <div><dt>Execution</dt><dd>Local simulation</dd></div>
        <div><dt>Shots</dt><dd>{provenance.shots.toLocaleString()}</dd></div>
        <div><dt>Seed</dt><dd className="mono">{provenance.seed}</dd></div>
        <div><dt>Ledger status</dt><dd>Off-chain example</dd></div>
      </dl>
      <ScientificEvidence circuitText={circuit} countsText={counts} declaredShots={provenance.shots} backend={provenance.backend.name} />
      <section className="panel" aria-labelledby="reproduce-example-title">
        <div className="panel-heading"><h2 id="reproduce-example-title">Reproduce these artifacts</h2></div>
        <div className="panel-body">
          <p>The simulator applies a Hadamard and a controlled X, then samples the resulting state. Its seed and runtime are in the provenance record.</p>
          <pre>python examples/bell-state/simulate.py --check</pre>
          <p><External href="https://github.com/AyushPaul26/shotlogquore/tree/shotlog-release/examples/bell-state">Simulator, counts, manifest and provenance</External></p>
        </div>
      </section>
    </div>
  </main>;
}
