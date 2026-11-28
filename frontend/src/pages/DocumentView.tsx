import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Icon from "../components/Icon";
import Highlighted from "../components/Highlighted";
import Cover from "../components/Cover";
import IconChip from "../components/IconChip";
import { useLibrary, useToast } from "../lib/store";
import * as api from "../lib/api";
import { ApiError, type AskResponse, type Page } from "../lib/api";
import { bytes, fmt, readingMinutes, relativeDate, title } from "../lib/format";
import { keywordsByDoc, paragraphs, queryTerms } from "../lib/text";
import type { Doc } from "../lib/types";

/** A reading view: the extracted text page by page, so citations land on the right page. */
export default function DocumentView() {
  const { id = "" } = useParams();
  const { docs, remove } = useLibrary();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [confirm, setConfirm] = useState(false);

  const q = new URLSearchParams(location.search).get("q") ?? "";
  const terms = q ? queryTerms(q) : [];
  const targetPage = location.hash.match(/^#page-(\d+)$/)?.[1];

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    api
      .getDocument(id)
      .then(({ doc, pages }) => {
        if (cancelled) return;
        setDoc(doc);
        setPages(pages);
        setState("ready");
      })
      .catch((e) => {
        if (cancelled) return;
        setState("missing");
        if (!(e instanceof ApiError && e.status === 404)) toast(e instanceof ApiError ? e.message : "Couldn't open that document.", "error");
      });
    return () => {
      cancelled = true;
    };
  }, [id, toast]);

  const kw = useMemo(() => (doc ? (keywordsByDoc(docs.some((d) => d.id === doc.id) ? docs : [doc, ...docs], 10).get(doc.id) ?? []) : []), [doc, docs]);

  useEffect(() => {
    if (state !== "ready" || !targetPage) return;
    const el = document.getElementById(`page-${targetPage}`);
    el?.scrollIntoView({ block: "start" });
    el?.focus({ preventScroll: true });
  }, [state, targetPage]);

  if (state === "loading") return <p className="soft">Opening the document…</p>;

  if (state === "missing" || !doc) {
    return (
      <div className="empty">
        <h2>That document isn't in your library</h2>
        <p className="soft">It may have been removed, or it belongs to a different account.</p>
        <Link className="btn btn-quiet" to="/app/library">
          Back to the library
        </Link>
      </div>
    );
  }

  return (
    <article className="reader">
      <Link to="/app/library" className="reader-back">
        <Icon name="back" size={16} /> Library
      </Link>

      <header className="card doc-head">
        <Cover id={doc.id} width={160} />
        <div>
          <h1 className="doc-head-title">{title(doc.filename)}</h1>
          <div className="doc-head-meta">
            {doc.sample && (
              <span className="stat-pill">
                <IconChip icon="sparkle" tone="lavender" size={22} /> Sample
              </span>
            )}
            <span className="stat-pill">
              <IconChip icon="pages" tone="peach" size={22} /> {fmt(doc.pageCount)} pages
            </span>
            <span className="stat-pill">
              <IconChip icon="words" tone="sage" size={22} /> {fmt(doc.wordCount)} words
            </span>
            <span className="stat-pill">
              <IconChip icon="clock" tone="blush" size={22} /> {readingMinutes(doc.wordCount)} min read
            </span>
            {!doc.sample && doc.sizeBytes ? (
              <span className="stat-pill">
                <IconChip icon="doc" tone="ink" size={22} /> {bytes(doc.sizeBytes)}
              </span>
            ) : null}
            <span className="stat-pill">Added {relativeDate(doc.addedAt).toLowerCase()}</span>
          </div>
        </div>
        <div className="doc-head-actions">
          <Link className="btn btn-quiet" to={`/app/graph?focus=${encodeURIComponent(doc.id)}`}>
            <Icon name="graph" size={16} /> Connections
          </Link>
          {confirm ? (
            <>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  try {
                    await remove(doc.id);
                    toast(`Removed ${doc.filename}.`);
                    navigate("/app/library");
                  } catch {
                    /* the store already showed the error */
                  }
                }}
              >
                Remove
              </button>
              <button className="btn btn-text" onClick={() => setConfirm(false)}>
                Keep
              </button>
            </>
          ) : (
            <button className="btn btn-quiet" onClick={() => setConfirm(true)} aria-label="Remove document">
              <Icon name="trash" size={16} />
            </button>
          )}
        </div>
      </header>

      <div className="reader-layout">
        <div className="reader-pages">
          {q && (
            <p className="reader-q">
              Highlighting <mark>{q}</mark>.{" "}
              <Link to={`/app/library/${doc.id}`} replace>
                Clear
              </Link>
            </p>
          )}
          {pages.length === 0 || pages.every((p) => !p.text.trim()) ? (
            <div className="reader-page">
              <p className="soft">No text was found in this PDF. If it's a scanned image, its text can't be read yet.</p>
            </div>
          ) : (
            pages.map((p) => (
              <section
                key={p.number}
                id={`page-${p.number}`}
                tabIndex={-1}
                className={`reader-page ${String(p.number) === targetPage ? "reader-target-page" : ""}`}
                aria-label={`Page ${p.number}`}
              >
                <a href={`#page-${p.number}`} className="page-label">
                  Page {p.number}
                </a>
                {paragraphs(p.text).map((para, i) => (
                  <p key={i} className="reader-p">
                    <Highlighted text={para} terms={terms} />
                  </p>
                ))}
              </section>
            ))
          )}
        </div>

        <aside className="reader-panel" aria-label="Document tools">
          <AskPanel docId={doc.id} docTitle={title(doc.filename)} terms={kw.slice(0, 3).map((k) => k.term)} />
          {pages.length > 1 && (
            <section className="card card-body panel-section">
              <h2 className="label">Jump to page</h2>
              <ol role="list" className="reader-toc">
                {pages.map((p) => (
                  <li key={p.number}>
                    <a href={`#page-${p.number}`} aria-current={String(p.number) === targetPage ? "true" : undefined}>
                      {p.number}
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {kw.length > 0 && (
            <section className="card card-body panel-section">
              <h2 className="label">Key terms</h2>
              <ul role="list" className="reader-terms">
                {kw.map((k) => (
                  <li key={k.term}>
                    <Link className="tag tag-term" to={`/app/search?q=${encodeURIComponent(k.term)}`}>
                      {k.term}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </article>
  );
}

/** Ask a question about this one document; sources link to pages on this screen. */
function AskPanel({ docId, docTitle, terms }: { docId: string; docTitle: string; terms: string[] }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<AskResponse | null>(null);
  const [error, setError] = useState("");

  const run = async (question: string) => {
    if (!question.trim()) return;
    setQ(question);
    setBusy(true);
    setError("");
    try {
      setRes(await api.ask(question, docId));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const jump = (page: number) => {
    const el = document.getElementById(`page-${page}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `#page-${page}`);
    document.querySelectorAll(".reader-target-page").forEach((n) => n.classList.remove("reader-target-page"));
    el?.classList.add("reader-target-page");
  };

  return (
    <section className="card ask-panel" aria-labelledby="ask-h">
      <div className="ask-panel-head">
        <IconChip icon="sparkle" tone="berry" size={32} />
        <div>
          <h2 id="ask-h" className="section-title">
            Ask this document
          </h2>
          <p>Answers cite the page they come from.</p>
        </div>
      </div>
      <form
        className="ask-panel-form"
        onSubmit={(e) => {
          e.preventDefault();
          void run(q);
        }}
      >
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question…" aria-label={`Ask a question about ${docTitle}`} />
        <button className="btn btn-primary" type="submit" disabled={busy || !q.trim()}>
          {busy ? "…" : "Ask"}
        </button>
      </form>
      <div className="ask-panel-body" aria-live="polite">
        {!res && !busy && !error && terms.length > 0 && (
          <div className="ask-panel-hints">
            {terms.map((t) => (
              <button key={t} type="button" onClick={() => run(`What does it say about ${t}?`)}>
                What does it say about {t}?
              </button>
            ))}
          </div>
        )}
        {busy && <p className="soft">Reading the document…</p>}
        {error && <p className="auth-error">{error}</p>}
        {res && !busy && (
          <>
            {res.status === "answered" && res.answer ? (
              <div className="ask-panel-answer">
                <AnswerText text={res.answer} onCite={(n) => jump(res.sources.find((s) => s.n === n)?.page ?? 1)} />
              </div>
            ) : res.status === "no_sources" ? (
              <p className="soft">This document doesn't mention that.</p>
            ) : (
              <p className="soft">Written answers are off on this server, so here are the closest passages.</p>
            )}
            {res.sources.length > 0 && (
              <ol className="ask-panel-sources" role="list">
                {res.sources.slice(0, 4).map((s) => (
                  <li key={s.n}>
                    <a
                      href={`#page-${s.page}`}
                      onClick={(e) => {
                        e.preventDefault();
                        jump(s.page);
                      }}
                    >
                      <span className="page-pill">p. {s.page}</span>
                      <strong>Source {s.n}</strong>
                      <span>{s.text}</span>
                    </a>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function AnswerText({ text, onCite }: { text: string; onCite: (n: number) => void }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[(\d+)\]/g)) {
    if (m.index! > last) parts.push(text.slice(last, m.index));
    const n = Number(m[1]);
    parts.push(
      <button key={m.index} type="button" className="cite-mark cite-btn" onClick={() => onCite(n)} aria-label={`Go to source ${n}`}>
        {n}
      </button>,
    );
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <p className="answer-text">{parts}</p>;
}
