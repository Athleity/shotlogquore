import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import threatModel from "../../docs/THREAT_MODEL.md?url";
import { Readiness, WalletHelp } from "./components/Readiness";
import { RunLookup } from "./components/RunLookup";
import { External, Fingerprint, IssueView, Link, short } from "./components/Ui";
import { EXPLORER } from "./lib/config";
import { deployment, deploymentError } from "./lib/deployment";
import { explain, type Issue } from "./lib/errors";
import { connectQorex, type Wallet } from "./lib/qorex";
import { History } from "./pages/History";
import { PlanRecord } from "./pages/PlanRecord";
import { Submit } from "./pages/Submit";

const Compare = lazy(() => import("./pages/Compare").then(({ Compare }) => ({ default: Compare })));
const Dashboard = lazy(() => import("./pages/Dashboard").then(({ Dashboard }) => ({ default: Dashboard })));
const Run = lazy(() => import("./pages/Run").then(({ Run }) => ({ default: Run })));
const BellExample = lazy(() => import("./pages/BellExample").then(({ BellExample }) => ({ default: BellExample })));

const links = [{ href: "/dashboard", label: "Dashboard" }, { href: "/submit", label: "Record" },
  { href: "/history", label: "History" }, { href: "/verify", label: "Verify" }, { href: "/compare", label: "Compare" }];

function currentPath() {
  return typeof window === "undefined" ? "/" : window.location.pathname.replace(/\/+$/, "") || "/";
}

function RouteContent({ path, children }: { path: string; children: ReactNode }) {
  const previous = useRef(path);
  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    window.scrollTo(0, 0);
    const main = document.getElementById("main-content");
    if (main) { main.tabIndex = -1; main.focus({ preventScroll: true }); }
  }, [path]);
  return <>{children}</>;
}

function ShotLogPage({ path, wallet, connect, connecting }: { path: string; wallet: Wallet | null; connect: () => void; connecting: boolean }) {
  switch (path) {
    case "/": return <Home wallet={wallet} connect={connect} connecting={connecting} />;
    case "/dashboard": return <Dashboard deployment={deployment} wallet={wallet} />;
    case "/submit": return <Submit key={path} deployment={deployment} wallet={wallet} connect={connect} />;
    case "/plan": return <Submit key={path} deployment={deployment} wallet={wallet} connect={connect} plan />;
    case "/history": return <History deployment={deployment} />;
    case "/compare": return <Compare deployment={deployment} />;
    case "/verify": return <VerifyHome />;
    case "/about": return <About />;
    case "/examples/bell": return <BellExample />;
    case "/wallet": return <main id="main-content" className="page page-wide">
      <div className="page-heading"><h1>Wallet and network</h1><p>Review the selected Diana account, signing key and ShotLog transaction window.</p></div>
      <Readiness wallet={wallet} deployment={deployment} connect={connect} connecting={connecting} />
    </main>;
  }
  if (path.startsWith("/plan/")) return <PlanRecord key={path} deployment={deployment} fingerprint={path.slice(6)} />;
  const verification = path.startsWith("/verify/");
  if (verification || path.startsWith("/run/")) return <Run key={path} deployment={deployment}
    locator={path.slice(verification ? 8 : 5)} wallet={wallet} connect={connect} verification={verification} />;
  return <main id="main-content" className="page"><div className="page-heading"><h1>Page not found</h1>
    <Link className="button secondary" href="/">Return home</Link></div></main>;
}

export function App() {
  const [path, setPath] = useState(currentPath);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [issue, setIssue] = useState<Issue | null>(null);
  const connectingNow = useRef(false);

  useEffect(() => {
    const onNavigate = () => setPath(currentPath());
    window.addEventListener("popstate", onNavigate);
    return () => { window.removeEventListener("popstate", onNavigate); };
  }, []);

  useEffect(() => {
    const title = links.find(({ href }) => href === path)?.label ??
      (path.startsWith("/run/") ? "Run record" : path.startsWith("/verify/") ? "Verification" :
        path.startsWith("/plan") ? "Plan commitment" : path === "/wallet" ? "Wallet" : path === "/about" ? "Help" :
          path === "/examples/bell" ? "Bell-state simulator" : path === "/" ? "" : "Page not found");
    document.title = title ? `${title} | ShotLog` : "ShotLog";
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

  const active = path.startsWith("/run/") ? "/history" : path.startsWith("/verify/") ? "/verify" : path === "/plan" ? "/submit" : path;
  return <div className="app-shell">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="wordmark" aria-label="ShotLog home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>ShotLog</Link>
        <nav aria-label="Main navigation">
          {links.map(({ href, label }) => <Link key={href} href={href} aria-current={active === href ? "page" : undefined}>{label}</Link>)}
        </nav>
        <div className="header-tools">
          <Link className="network-label" href="/wallet">Diana testnet</Link>
          {wallet ? <details className="wallet-menu"><summary title={wallet.address}><span className="wallet-connected-dot" aria-hidden="true" />{short(wallet.address)}</summary>
            <div className="wallet-popover">
              <p className="caption">Connected with QoreX</p>
              <Fingerprint value={wallet.address} label="EVM account" /><Fingerprint value={wallet.qorAddress} label="QoreX account" />
              <Link href="/wallet">Wallet readiness</Link>
              <button className="text-button" type="button" onClick={() => { setWallet(null); setIssue(null); }}>Disconnect</button>
            </div>
          </details> : <button type="button" className="button secondary connect-button" onClick={() => void connect()} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect QoreX"}
          </button>}
        </div>
      </div>
    </header>
    {issue && <aside className="page wallet-notice" aria-label="Wallet connection"><IssueView issue={issue} /><WalletHelp /></aside>}
    <Suspense fallback={<main id="main-content" className="page"><p role="status">Loading page…</p></main>}>
      <RouteContent path={path}>
        <ShotLogPage path={path} wallet={wallet} connect={connect} connecting={connecting} />
      </RouteContent>
    </Suspense>
    <footer className="site-footer"><div className="footer-inner">
      <span>ShotLog on QoreChain Diana</span><div><Link href="/about">About and help</Link><Link href="/wallet">Wallet</Link><External href={EXPLORER}>QoreChain Explorer</External></div>
    </div></footer>
  </div>;
}

function Home({ wallet, connect, connecting }: { wallet: Wallet | null; connect: () => void; connecting: boolean }) {
  return <main id="main-content" className="page home-page">
    <div className="home-layout">
      <div className="hero">
        <h1>ShotLog</h1>
        <p className="hero-lead">A public ledger for quantum experiments.</p>
        <p className="hero-detail">Sign experiment fingerprints with ML-DSA-87, verify shared files, and record independent replications on Diana.</p>
        <div className="actions hero-actions"><Link className="button primary" href="/submit">Record a run</Link>
          <Link className="button secondary" href="/verify">Verify a record</Link></div>
        <div className="ledger-status">
          <span className="ledger-mark" aria-hidden="true"><i /><i /><i /></span>
          {deploymentError ? <p role="status">{deploymentError}</p> : deployment && <div><p>ShotLog contract on diana</p><Fingerprint value={deployment.address} label="contract address" /></div>}
        </div>
      </div>
      <figure className="ledger-preview">
        <figcaption>
          <span className="caption">Illustrative photo by <External href="https://commons.wikimedia.org/wiki/File:IBM_Q_system_(Fraunhofer_2).jpg">IBM Research</External> · <External href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</External> · resized and cropped</span>
          <Link href="/run/1">Inspect Diana Run 1</Link>
        </figcaption>
        <Link className="ledger-preview-link" href="/run/1" aria-label="Explore Diana Run 1">
          <img src="/ibm-quantum-system-one.webp" width="1920" height="1332" fetchPriority="high" alt="IBM Quantum System One inside its illuminated glass enclosure" />
          <span className="ledger-preview-overlay" aria-hidden="true">Explore Diana Run 1 <span>→</span></span>
        </Link>
        <p className="caption">Explore a verified experiment record on QoreChain Diana.</p>
      </figure>
    </div>
    <section className="panel home-lookup" aria-labelledby="lookup-heading">
      <div className="panel-body"><div><h2 id="lookup-heading">Find a run</h2><p>Open a ledger record to inspect fingerprints, check files, or attest.</p></div><RunLookup /></div>
    </section>
    <div className="home-support">
      <div className="home-notes">
        <div><h2>Evidence stays inspectable</h2><p>Circuit and counts files stay in your browser. Reviewers reconstruct the fingerprints from files you share directly.</p></div>
        <div><h2>History includes attestations</h2><p>A separate account can record an agreement or disagreement with its own result fingerprint.</p><Link href="/dashboard">Open the research dashboard</Link></div>
      </div>
      <Readiness wallet={wallet} deployment={deployment} connect={connect} connecting={connecting} />
    </div>
  </main>;
}

function VerifyHome() {
  return <main id="main-content" className="page page-wide">
    <div className="page-heading"><h1>Verify a record</h1><p>Check the Diana signature and match the shared files against the recorded fingerprints.</p></div>
    <section className="panel verify-lookup" aria-labelledby="verification-lookup-title">
      <div className="panel-heading"><h2 id="verification-lookup-title">Find the evidence</h2></div>
      <div className="panel-body"><RunLookup verification /></div>
      <div className="verify-example">
        <p className="caption">A wallet is optional for public verification.</p>
        <Link href="/verify/1">Open the evidence for Run 1</Link>
      </div>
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
          <p><Link href="/examples/bell">Reproduce the local Bell-state simulation</Link></p>
          <p><External href={threatModel}>ShotLog threat model</External></p>
          <p><External href="https://github.com/AyushPaul26/shotlogquore/blob/shotlog-release/docs/SECURITY_REVIEW.md">Release security review</External></p>
        </div>
      </section>
    </div>
  </main>;
}
