import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Highlighted from "../components/Highlighted";
import Cover, { coverTone } from "../components/Cover";
import TopicTiles from "../components/TopicTiles";
import { useCapabilities, useLibrary, useRecentSearches } from "../lib/store";
import * as api from "../lib/api";
import { ApiError, type AskResponse, type SearchHit, type SearchResponse } from "../lib/api";
import { topTerms } from "../lib/text";
import { fmt, title } from "../lib/format";

type Mode = "search" | "ask";

function passageHref(hit: SearchHit, q: string) {
  return `/app/library/${hit.document_id}?q=${encodeURIComponent(q)}#page-${hit.page}`;
}

function MatchedBy({ hit }: { hit: SearchHit }) {
  if (hit.matched_by.length === 2) return <span className="match match-both">Matched words and meaning</span>;
  if (hit.matched_by[0] === "meaning") return <span className="match match-meaning">Similar meaning</span>;
  return null;
}

/** Turns "[1][3]" markers in an answer into links to the matching source cards. */
function AnswerText({ text, onCite }: { text: string; onCite: (n: number) => void }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[(\d+)\]/g)) {
    if (m.index! > last) parts.push(text.slice(last, m.index));
    const n = Number(m[1]);
    parts.push(
      <button key={m.index} type="button" className="cite-mark cite-btn" onClick={() => onCite(n)} aria-label={`Source ${n}`}>
        {n}
      </button>,
    );
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <p className="answer-text">{parts}</p>;
}

export default function Search() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const scope = params.get("doc") ?? "";
  const mode: Mode = params.get("mode") === "ask" ? "ask" : "search";
  const { docs } = useLibrary();
  const caps = useCapabilities();
  const { recent, add, clear } = useRecentSearches();
  const [draft, setDraft] = useState(q);
  const [active, setActive] = useState<number | null>(null);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [answer, setAnswer] = useState<AskResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDraft(q), [q]);
  useEffect(() => {
    if (!q) inputRef.current?.focus();
  }, [q, mode]);

  useEffect(() => {
    setResult(null);
    setAnswer(null);
    if (!q) return;
    add(q);
    let cancelled = false;
    setLoading(true);
    setError("");
    const run =
      mode === "ask"
        ? api.ask(q, scope || undefined).then((r) => !cancelled && setAnswer(r))
        : api.searchPassages(q, scope || undefined).then((r) => !cancelled && setResult(r));
    run
      .catch((e) => !cancelled && setError(e instanceof ApiError ? e.message : "Search didn't work. Try again."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [q, scope, mode, add]);

  const suggestions = useMemo(() => topTerms(docs, 9), [docs]);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    update({ q: draft.trim() });
  };

  const hits: SearchHit[] = mode === "ask" ? (answer?.sources ?? []) : (result?.results ?? []);
  const terms = (mode === "ask" ? answer?.terms : result?.terms) ?? [];
  const sources = useMemo(() => {
    const order: number[] = [];
    for (const h of hits) if (!order.includes(h.document_id)) order.push(h.document_id);
    return order.map((id) => hits.find((h) => h.document_id === id)!);
  }, [hits]);

  const scrollToSource = (n: number) => {
    document.getElementById(`source-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setActive(n);
  };

  return (
    <div className={`search ${q ? "search-has" : "search-idle"}`}>
      <form className="search-form" role="search" onSubmit={submit}>
        {!q && (
          <label htmlFor="search-input" className="search-prompt">
            {mode === "ask" ? "Ask your documents a question" : "What are you looking for?"}
          </label>
        )}
        <div className="segmented search-modes" role="group" aria-label="Mode">
          <button type="button" aria-pressed={mode === "search"} onClick={() => update({ mode: "" })}>
            Search passages
          </button>
          <button type="button" aria-pressed={mode === "ask"} onClick={() => update({ mode: "ask" })}>
            Ask a question
          </button>
        </div>
        <div className="search-line">
          <input
            id="search-input"
            ref={inputRef}
            className="search-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={mode === "ask" ? "How much notice do I need to give to end the lease?" : "A clause, a name, a phrase you half remember"}
            aria-label={mode === "ask" ? "Question" : "Search"}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={mode === "ask" ? 500 : 300}
          />
          <button type="submit" className="btn btn-primary" disabled={!draft.trim()}>
            {mode === "ask" ? "Ask" : "Search"}
          </button>
        </div>
        <div className="search-scope" role="group" aria-label="Search in">
          <button type="button" className="tag" aria-pressed={!scope} onClick={() => update({ doc: "" })}>
            All documents
          </button>
          {docs.slice(0, 10).map((d) => (
            <button key={d.id} type="button" className="tag" aria-pressed={scope === d.id} onClick={() => update({ doc: d.id })}>
              {title(d.filename)}
            </button>
          ))}
        </div>
        {caps && (
          <p className="search-caps">
            {caps.semantic_search ? "Matches by keywords and by meaning." : "Matches by keywords. Meaning-based search can be turned on; see Settings."}
            {mode === "ask" && !caps.ai_answers && " Written answers are off, so you'll see the best passages instead."}
          </p>
        )}
      </form>

      {!q && (
        <div className="search-start">
          {recent.length > 0 && (
            <section>
              <div className="search-start-head">
                <h2 className="label">Recent</h2>
                <button className="btn btn-text" type="button" onClick={clear}>
                  Clear
                </button>
              </div>
              <ul role="list" className="search-list">
                {recent.map((r) => (
                  <li key={r}>
                    <Link to={`/app/search?q=${encodeURIComponent(r)}${mode === "ask" ? "&mode=ask" : ""}`}>{r}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {suggestions.length > 0 && mode === "search" && (
            <section className="search-browse">
              <h2 className="label">Browse by topic</h2>
              <TopicTiles topics={suggestions} />
            </section>
          )}
          {docs.length === 0 && (
            <p className="soft">
              There's nothing to search yet. <Link to="/app">Add a PDF</Link> first.
            </p>
          )}
        </div>
      )}

      {q && (
        <div className="results" aria-busy={loading}>
          {loading && <p className="results-count soft">{mode === "ask" ? "Reading your documents…" : "Searching…"}</p>}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          {!loading && !error && mode === "ask" && answer && (
            <section className="answer" aria-label="Answer">
              {answer.status === "answered" && answer.answer ? (
                <>
                  <h2 className="label">Answer from your documents</h2>
                  <AnswerText text={answer.answer} onCite={scrollToSource} />
                </>
              ) : answer.status === "no_sources" ? (
                <p className="answer-text">None of your documents mention that. Try different words, or add the document that would answer it.</p>
              ) : (
                <>
                  <h2 className="label">Most relevant passages</h2>
                  <p className="soft answer-note">
                    Written answers need an Anthropic API key on the server. Set <code>ANTHROPIC_API_KEY</code> and restart the backend.
                  </p>
                </>
              )}
            </section>
          )}

          {!loading && !error && (result || answer) && (
            <>
              {mode === "search" && (
                <p className="results-count soft" aria-live="polite">
                  {hits.length === 0
                    ? `Nothing found for “${q}”.`
                    : `${fmt(hits.length)} ${hits.length === 1 ? "passage" : "passages"} in ${fmt(sources.length)} ${sources.length === 1 ? "document" : "documents"}`}
                </p>
              )}

              {hits.length === 0 && mode === "search" ? (
                <div className="empty">
                  <h2>No passage mentions that</h2>
                  <p className="soft">Try fewer or different words{scope ? ", or search all documents" : ""}.</p>
                  {scope && (
                    <button className="btn btn-quiet" onClick={() => update({ doc: "" })}>
                      Search all documents
                    </button>
                  )}
                </div>
              ) : hits.length > 0 ? (
                <div className={`results-grid ${mode === "ask" ? "results-grid-single" : ""}`}>
                  <ol className="results-list" role="list">
                    {hits.map((h, i) => {
                      const n = h.n ?? sources.findIndex((s) => s.document_id === h.document_id) + 1;
                      const cited = mode === "ask" && !!answer?.cited.includes(n);
                      return (
                        <li
                          key={`${h.document_id}-${h.page}-${i}`}
                          id={mode === "ask" ? `source-${n}` : undefined}
                          className={`result ${active === n ? "result-active" : ""} ${cited ? "result-cited" : ""}`}
                          onMouseEnter={() => setActive(n)}
                          onMouseLeave={() => setActive(null)}
                        >
                          <Link to={passageHref(h, q)} className="result-thumb" tabIndex={-1} aria-hidden="true">
                            <Cover id={String(h.document_id)} width={88} fixedRatio={1.3} />
                          </Link>
                          <div className="result-body">
                            <blockquote className="result-text">
                              <Highlighted text={h.text} terms={terms} />
                              <sup className="cite-mark" aria-label={`Source ${n}`}>
                                {n}
                              </sup>
                            </blockquote>
                            <p className="result-cite">
                              <span className="cite-tab" style={{ background: coverTone(String(h.document_id)).bg }} aria-hidden="true" />
                              <Link to={passageHref(h, q)} onFocus={() => setActive(n)} onBlur={() => setActive(null)}>
                                {title(h.filename)}
                              </Link>
                              <span className="page-pill">Page {h.page}</span>
                              <MatchedBy hit={h} />
                              {i === 0 && mode === "search" && <span className="tag tag-ok">Best match</span>}
                              {cited && <span className="tag tag-ok">Cited in answer</span>}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  {mode === "search" && (
                    <aside className="sources" aria-label="Sources">
                      <h2 className="label">Sources</h2>
                      <ol role="list">
                        {sources.map((s, i) => {
                          const pages = [...new Set(hits.filter((h) => h.document_id === s.document_id).map((h) => h.page))].sort((a, b) => a - b);
                          return (
                            <li key={s.document_id} className={`source ${active === i + 1 ? "source-active" : ""}`}>
                              <span className="source-cover">
                                <Cover id={String(s.document_id)} width={56} fixedRatio={1.3} />
                                <span className="source-n num">{i + 1}</span>
                              </span>
                              <div>
                                <Link to={`/app/library/${s.document_id}?q=${encodeURIComponent(q)}`}>{title(s.filename)}</Link>
                                <p className="soft">
                                  {pages.length === 1 ? "Page" : "Pages"} {pages.join(", ")}
                                </p>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </aside>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>
      )}
    </div>
  );
}
