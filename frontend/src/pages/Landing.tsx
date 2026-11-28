import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Wordmark from "../components/Wordmark";
import PaperField from "../components/PaperField";
import Highlighted from "../components/Highlighted";
import Cover from "../components/Cover";
import AppMock from "../components/AppMock";
import Icon from "../components/Icon";
import IconChip from "../components/IconChip";
import { SAMPLE_DOCS } from "../lib/samples";
import { excerpt, queryTerms, searchLibrary } from "../lib/text";
import { title } from "../lib/format";
import { useAuth } from "../lib/store";

const SUGGESTIONS = ["notice period", "payment terms", "first week", "renewal"];

export default function Landing() {
  const { status } = useAuth();
  const signedIn = status === "signed-in";

  return (
    <div className="landing">
      <a className="skip-link" href="#top">
        Skip to content
      </a>
      <header className="land-nav">
        <Wordmark />
        <nav aria-label="Site">
          <a href="#features-h">Features</a>
          <a href="#try">Live demo</a>
          <a href="#how">How it works</a>
          {signedIn ? (
            <Link to="/app" className="btn btn-primary">
              Open your library
            </Link>
          ) : (
            <>
              <Link to="/login" className="land-signin">
                Sign in
              </Link>
              <Link to="/signup" className="btn btn-primary">
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      <main id="top">
        <section className="lp-hero">
          <div className="lp-hero-copy">
            <p className="lp-badge">
              <Icon name="sparkle" size={14} /> Answers that cite the exact page
            </p>
            <h1 className="display lp-title">Every document you keep, beautifully findable.</h1>
            <p className="lp-lede">
              Findwise reads your PDFs, searches them by keyword and by meaning, and answers your questions with the page each
              answer came from.
            </p>
            <div className="hero-actions">
              <Link to={signedIn ? "/app" : "/signup"} className="btn btn-primary btn-lg">
                {signedIn ? "Open your library" : "Get started free"} <Icon name="arrow" size={16} />
              </Link>
              <a href="#try" className="btn btn-quiet btn-lg">
                Try a live search
              </a>
            </div>
            <ul className="lp-checks" role="list">
              <li>
                <Icon name="layers" size={15} /> Hybrid keyword and meaning search
              </li>
              <li>
                <Icon name="quote" size={15} /> Page-level citations
              </li>
              <li>
                <Icon name="lock" size={15} /> Private accounts
              </li>
            </ul>
          </div>
          <div className="lp-shot">
            <AppMock />
          </div>
        </section>

        <section className="lp-features" aria-labelledby="features-h">
          <div className="lp-section-head">
            <h2 id="features-h" className="lp-h2">
              Everything you need to find the line that matters
            </h2>
            <p className="soft">Built for contracts, handbooks, reports and research: documents you come back to.</p>
          </div>
          <div className="lp-feature-grid">
            {(
              [
                ["sparkle", "berry", "Ask with citations", "Ask in plain words. Answers quote your documents and link to the page, so you can check every claim."],
                ["search", "blush", "Search by meaning", "Keyword ranking (BM25) fused with semantic embeddings finds passages that say it differently."],
                ["pages", "peach", "Page-accurate reader", "Open any result at the exact page, with your search terms highlighted."],
                ["graph", "sage", "See connections", "An interactive map shows which documents share ideas, and how."],
                ["chart", "lavender", "Library insights", "Growth, length and topics across everything you've added, at a glance."],
                ["lock", "ink", "Private by default", "Your own account, hashed passwords and server-side sessions. Nobody else sees your files."],
              ] as const
            ).map(([icon, tone, h, p]) => (
              <article key={h} className="card lp-feature">
                <IconChip icon={icon} tone={tone} size={40} />
                <h3>{h}</h3>
                <p>{p}</p>
              </article>
            ))}
          </div>
        </section>

        <LiveDemo />

        <section className="lp-graph">
          <div className="lp-graph-copy">
            <h2 className="lp-h2">Your documents, connected</h2>
            <p className="soft">
              Findwise links documents through the ideas they share. Move from a supplier review to the contract it mentions, or
              see which notes back up a decision.
            </p>
            <Link to={signedIn ? "/app/graph" : "/signup"} className="btn btn-quiet">
              Explore connections <Icon name="arrow" size={16} />
            </Link>
          </div>
          <div className="lp-graph-art">
            <PaperField />
          </div>
        </section>

        <section id="how" className="lp-how" aria-labelledby="how-h">
          <h2 id="how-h" className="lp-h2">
            From a pile of PDFs to answers in three steps
          </h2>
          <ol className="lp-steps" role="list">
            {(
              [
                ["upload", "peach", "Upload", "Drop in PDFs up to 10 MB. Findwise extracts the text of every page."],
                ["layers", "lavender", "Index", "Pages become passages, indexed for keywords and embedded for meaning."],
                ["sparkle", "blush", "Ask", "Search or ask a question. Every result points to its page."],
              ] as const
            ).map(([icon, tone, h, p], i) => (
              <li key={h} className="card lp-step">
                <span className="lp-step-n">{i + 1}</span>
                <IconChip icon={icon} tone={tone} size={40} />
                <h3>{h}</h3>
                <p className="soft">{p}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-cta mesh">
          <h2 className="lp-h2">Start with one document. See what it knows.</h2>
          <p>Free while in early access. Four sample documents are ready in your account.</p>
          <Link to={signedIn ? "/app" : "/signup"} className="btn btn-primary btn-lg">
            {signedIn ? "Open your library" : "Create your free account"} <Icon name="arrow" size={16} />
          </Link>
        </section>
      </main>

      <footer className="land-foot">
        <Wordmark size={20} />
        <p>A visual library for the documents you keep.</p>
        <nav aria-label="Footer">
          <Link to="/login">Sign in</Link>
          <Link to="/signup">Create account</Link>
        </nav>
      </footer>
    </div>
  );
}

function LiveDemo() {
  const [q, setQ] = useState("notice period");
  const results = useMemo(() => searchLibrary(SAMPLE_DOCS, q, 2), [q]);
  const terms = queryTerms(q);

  return (
    <section id="try" className="demo" aria-labelledby="demo-title">
      <div className="demo-intro">
        <h2 id="demo-title" className="display demo-title">
          Ask four sample documents a question
        </h2>
        <p>
          A lease, a supplier review, a handbook and some research notes. Type anything. Results come from their real
          text, with citations.
        </p>
        <div className="demo-suggest" role="group" aria-label="Example searches">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="tag" aria-pressed={q === s} onClick={() => setQ(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="demo-board">
        <label className="demo-field">
          <span className="sr-only">Search the sample documents</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20" strokeLinecap="round" />
          </svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the samples" />
        </label>
        <div aria-live="polite" className="demo-results">
          {results.length === 0 ? (
            <p className="demo-none">Nothing in the samples mentions that. Try “deposit” or “buddy”.</p>
          ) : (
            results.map((r, i) => (
              <article key={`${r.doc.id}-${r.index}`} className="demo-result">
                <Cover id={r.doc.id} width={96} className="demo-thumb" fixedRatio={1.3} />
                <div>
                  <p className="demo-text">
                    <Highlighted text={excerpt(r.text, terms, 240)} terms={terms} />
                    <sup className="cite-mark">{i + 1}</sup>
                  </p>
                  <p className="demo-cite">
                    {title(r.doc.filename)}
                  </p>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
