import { useCallback, useEffect, useRef, useState } from "react";
import threatModel from "../../docs/THREAT_MODEL.md?url";
import { Readiness, WalletHelp } from "./components/Readiness";
import { RunLookup } from "./components/RunLookup";
import { External, Fingerprint, IssueView, Link, short } from "./components/Ui";
import { EXPLORER } from "./lib/config";
import { deployment, deploymentError } from "./lib/deployment";
import { explain, type Issue } from "./lib/errors";
import { connectQorex, type Wallet } from "./lib/qorex";
import { History } from "./pages/History";
import { Run } from "./pages/Run";
import { Submit } from "./pages/Submit";

const links = [{ href: "/submit", label: "Record" }, { href: "/history", label: "History" }, { href: "/about", label: "About" }];

function currentPath() {
  return typeof window === "undefined" ? "/" : window.location.pathname.replace(/\/+$/, "") || "/";
}

export function App() {
  const [path, setPath] = useState(currentPath);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const connectingNow = useRef(false);
  const previousPath = useRef(path);

  useEffect(() => {
    const onNavigate = () => setPath(currentPath());
    window.addEventListener("popstate", onNavigate);
    return () => { window.removeEventListener("popstate", onNavigate); };
  }, []);

  useEffect(() => {
    if (previousPath.current === path) return;
    previousPath.current = path;
    window.scrollTo(0, 0);
    const main = document.getElementById("main-content");
    if (main) { main.tabIndex = -1; main.focus({ preventScroll: true }); }
  }, [path]);

  useEffect(() => {
    if (!wallet) return;
    const reset = () => {
      setWallet(null);
      setIssue({ message: "The wallet or network changed. Reconnect QoreX to continue." });
    };
    wallet.evm.on?.("accountsChanged", reset);
    wallet.evm.on?.("chainChanged", reset);
    window.addEventListener("qorex_keystorechange", reset);
    return () => {
      wallet.evm.removeListener?.("accountsChanged", reset);
      wallet.evm.removeListener?.("chainChanged", reset);
      window.removeEventListener("qorex_keystorechange", reset);
    };
  }, [wallet]);

  const connect = useCallback(async () => {
    if (connectingNow.current) return;
    connectingNow.current = true;
    setIssue(null);
    setConnecting(true);
    try { setWallet(await connectQorex()); }
    catch (error) { setWallet(null); setIssue(explain(error)); }
    finally { setConnecting(false); connectingNow.current = false; }
  }, []);

  const active = path.startsWith("/run/") ? "/history" : path === "/plan" ? "/submit" : path;
  return <div className="app-shell">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="wordmark" aria-label="ShotLog home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>ShotLog</Link>
        <nav aria-label="Main navigation">
          {links.map(({ href, label }) => <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{label}</Link>)}
        </nav>
        <div className="header-tools">
          <span className="network-label"><span aria-hidden="true" />Diana testnet</span>
          {wallet ? <details className="wallet-menu"><summary title={wallet.address}><span className="wallet-connected-dot" aria-hidden="true" />{short(wallet.address)}</summary>
            <div className="wallet-popover">
              <p className="caption">Connected with QoreX</p>
              <Fingerprint value={wallet.address} label="EVM account" /><Fingerprint value={wallet.qorAddress} label="QoreX account" />
              <button className="text-button" type="button" onClick={() => { setWallet(null); setIssue(null); }}>Disconnect</button>
            </div>
          </details> : <button type="button" className="button secondary connect-button" onClick={() => void connect()} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect QoreX"}
          </button>}
        </div>
      </div>
    </header>
    {issue && <aside className="page wallet-notice" aria-label="Wallet connection"><IssueView issue={issue} /><WalletHelp /></aside>}
    {path === "/" ? <Home wallet={wallet} connect={connect} connecting={connecting} /> :
      path === "/submit" || path === "/plan" ? <Submit key={path} deployment={deployment} wallet={wallet} connect={connect} plan={path === "/plan"} /> :
      path === "/history" ? <History deployment={deployment} /> :
      path === "/about" ? <About /> :
      path.startsWith("/run/") ? <Run key={path} deployment={deployment} locator={path.slice(5)} wallet={wallet} connect={connect} /> :
      <main id="main-content" className="page"><div className="page-heading"><h1>Page not found</h1><Link className="button secondary" href="/">Return home</Link></div></main>}
    <footer className="site-footer"><div className="footer-inner">
      <span>ShotLog on QoreChain diana</span><div><Link href="/about">About the ledger</Link><External href={EXPLORER}>QoreChain Explorer</External></div>
    </div></footer>
  </div>;
}

function Home({ wallet, connect, connecting }: { wallet: Wallet | null; connect: () => void; connecting: boolean }) {
  return <main id="main-content" className="page home-page">
    <div className="home-layout">
      <div className="hero">
        <p className="eyebrow">Quantum experiment ledger</p>
        <h1>ShotLog</h1>
        <p className="hero-lead">An on-chain record for quantum experiments and their replications.</p>
        <p className="hero-detail">Sign a fingerprint with ML-DSA-87, check the shared files, and record an independent replication.</p>
        <div className="actions hero-actions"><Link className="button primary" href="/submit">Record a run <span aria-hidden="true">→</span></Link>
          <Link className="button secondary" href="/history">Browse history</Link></div>
        <div className="ledger-status">
          <span className="ledger-mark" aria-hidden="true"><i /><i /><i /></span>
          {deploymentError ? <p role="status">{deploymentError}</p> : deployment && <div><p>ShotLog contract on diana</p><Fingerprint value={deployment.address} label="contract address" /></div>}
        </div>
      </div>
      <Readiness wallet={wallet} deployment={deployment} connect={connect} connecting={connecting} />
    </div>
    <section className="panel home-lookup" aria-labelledby="lookup-heading">
      <div className="panel-body"><div><h2 id="lookup-heading">Find a run</h2><p>Open a ledger record to inspect fingerprints, check files, or attest.</p></div><RunLookup /></div>
    </section>
    <section className="home-notes" aria-label="What ShotLog records">
      <div><h2>Files stay with you</h2><p>ShotLog fingerprints circuit and counts files in your browser. Share the files and manifest with reviewers directly.</p></div>
      <div><h2>Replications have a record</h2><p>Another account can sign an agreement or disagreement and attach its own result fingerprint.</p></div>
    </section>
  </main>;
}

function About() {
  return <main id="main-content" className="page page-wide">
    <div className="page-heading"><Link href="/" className="back-link">← Home</Link><h1>About ShotLog</h1>
      <p>A research ledger for quantum experiment fingerprints on the QoreChain diana testnet.</p></div>
    <div className="form-stack">
      <section className="panel" aria-labelledby="evidence-heading">
        <div className="panel-heading"><h2 id="evidence-heading">What a record proves</h2></div>
        <div className="panel-body reading">
          <p>A confirmed run records a fingerprint signed by an account’s registered ML-DSA-87 key. The ledger records its block and time, plus any later attestations from other accounts.</p>
          <p>Hardware, job details and results are claims by the signer. An attestation records another account’s verdict. The ledger cannot independently establish where or whether an experiment ran.</p>
          <p>The author hash chain checks the order and completeness of submitted records. Runs that never reach ShotLog leave no trace here.</p>
        </div>
      </section>
      <section className="panel" aria-labelledby="artifacts-heading">
        <div className="panel-heading"><h2 id="artifacts-heading">Files and review</h2></div>
        <div className="panel-body reading">
          <p>The circuit, counts and manifest files are processed locally. Share those files separately so another researcher can compare their fingerprints with the ledger.</p>
          <p>The sampling comparison uses measured counts and shows the 99% bound and pooled chi-square p-value. The replicator makes the final choice.</p>
          <p><External href={threatModel}>ShotLog threat model</External></p>
          <p>Audit reports are pending.</p>
        </div>
      </section>
    </div>
  </main>;
}
