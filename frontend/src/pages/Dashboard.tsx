import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import UploadDrop from "../components/UploadDrop";
import Cover from "../components/Cover";
import Icon from "../components/Icon";
import IconChip, { type ChipTone } from "../components/IconChip";
import { AreaChart, Sparkline, dayLabels, perDay } from "../components/Charts";
import { useAuth, useLibrary, useRecentSearches } from "../lib/store";
import { fmt, greeting, readingMinutes, relativeDate, title } from "../lib/format";
import { topTerms } from "../lib/text";

const BAR_COLOURS = ["#DA627D", "#B9A6DE", "#F2B98A", "#A9C29C", "#FFA5AB", "#A53860"];

export default function Dashboard() {
  const { docs, uploads, loading } = useLibrary();
  const { user } = useAuth();
  const { recent } = useRecentSearches();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const words = docs.reduce((n, d) => n + d.wordCount, 0);
  const pages = docs.reduce((n, d) => n + d.pageCount, 0);
  const topics = useMemo(() => topTerms(docs, 6), [docs]);
  const dates = docs.map((d) => d.addedAt);
  const daily14 = perDay(dates, 14);
  const daily30 = perDay(dates, 30);
  const thisWeek = daily14.slice(-7).reduce((a, b) => a + b, 0);
  const first = user?.name.split(" ")[0] ?? "";

  const suggestions = useMemo(() => {
    const out: string[] = [];
    if (docs.some((d) => d.sample && d.filename.startsWith("Lease"))) out.push("How much notice do I need to end the lease?");
    if (docs.some((d) => d.sample && d.filename.startsWith("Q3"))) out.push("Which supplier contract renews soon?");
    for (const t of topics.slice(0, 3)) if (out.length < 3) out.push(`What do my documents say about ${t.term}?`);
    return out.slice(0, 3);
  }, [docs, topics]);

  const ask = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(`/app/search?mode=ask&q=${encodeURIComponent(q.trim())}`);
  };

  const kpis: { label: string; value: string; icon: string; tone: ChipTone; foot: string; spark?: number[]; delta?: string }[] = [
    { label: "Documents", value: fmt(docs.length), icon: "doc", tone: "lavender", foot: "Added, last 14 days", spark: daily14, delta: thisWeek ? `+${thisWeek} this week` : undefined },
    { label: "Pages read", value: fmt(pages), icon: "pages", tone: "peach", foot: `${docs.length ? fmt(Math.round(pages / docs.length)) : 0} per document` },
    { label: "Words indexed", value: fmt(words), icon: "words", tone: "sage", foot: `About ${fmt(readingMinutes(words))} minutes of reading` },
    { label: "Your files", value: fmt(uploads.length), icon: "upload", tone: "blush", foot: uploads.length ? `Plus ${fmt(docs.length - uploads.length)} samples` : "Upload your first PDF" },
  ];

  return (
    <div className="dash">
      <section className="mesh dash-hero">
        <div>
          <h1 className="dash-hello">
            {greeting()}
            {first ? `, ${first}` : ""}
          </h1>
          <p className="dash-sub">
            {loading ? "Opening your library…" : "Ask anything about your documents. Every answer cites the page it came from."}
          </p>
          <form className="ask-box" onSubmit={ask} role="search">
            <Icon name="sparkle" className="ask-icon" />
            <label htmlFor="desk-ask" className="sr-only">
              Ask a question
            </label>
            <input id="desk-ask" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask a question about your documents…" autoComplete="off" />
            <button className="btn btn-primary" type="submit" disabled={!q.trim()}>
              Ask
            </button>
          </form>
          {suggestions.length > 0 && (
            <div className="ask-suggest">
              {suggestions.map((s) => (
                <Link key={s} to={`/app/search?mode=ask&q=${encodeURIComponent(s)}`}>
                  <Icon name="sparkle" size={12} /> {s}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="dash-fan" aria-hidden="true">
          {(docs.length ? docs.slice(0, 3) : [{ id: "e1" }, { id: "e2" }, { id: "e3" }]).map((d) => (
            <Cover key={d.id} id={d.id} width={200} fixedRatio={1.32} />
          ))}
        </div>
      </section>

      <section className="kpis-row" aria-label="Library at a glance">
        {kpis.map((k) => (
          <div key={k.label} className="card kpi-card">
            <IconChip icon={k.icon} tone={k.tone} size={38} />
            <span className="kpi-label">{k.label}</span>
            <span className="kpi-value num">{k.value}</span>
            <span className="kpi-foot">
              <span>{k.delta ? <span className="kpi-delta">{k.delta}</span> : k.foot}</span>
              {k.spark && <Sparkline values={k.spark} />}
            </span>
          </div>
        ))}
      </section>

      <div className="dash-grid">
        <section className="card" aria-labelledby="growth-h">
          <div className="card-head">
            <div className="card-head-left">
              <IconChip icon="chart" tone="blush" size={30} />
              <h2 id="growth-h" className="section-title">
                Library growth, last 30 days
              </h2>
            </div>
            <Link to="/app/analytics">Insights</Link>
          </div>
          <div className="card-body">
            <AreaChart series={daily30.map((_, i) => daily30.slice(0, i + 1).reduce((a, b) => a + b, 0) + (docs.length - daily30.reduce((a, b) => a + b, 0)))} labels={dayLabels(30)} label="Documents in your library" />
          </div>
        </section>

        <section className="card" aria-labelledby="topics-h">
          <div className="card-head">
            <div className="card-head-left">
              <IconChip icon="layers" tone="lavender" size={30} />
              <h2 id="topics-h" className="section-title">
                Top topics
              </h2>
            </div>
            <Link to="/app/graph">Connections</Link>
          </div>
          <div className="card-body">
            {topics.length === 0 ? (
              <p className="soft">Topics appear once you add documents.</p>
            ) : (
              <ul className="topic-bars" role="list">
                {topics.map((t, i) => (
                  <li key={t.term}>
                    <Link to={`/app/search?q=${encodeURIComponent(t.term)}`}>
                      <span>{t.term}</span>
                      <span className="topic-bar-n num">
                        {fmt(t.count)} mentions in {t.docs} {t.docs === 1 ? "doc" : "docs"}
                      </span>
                      <span className="topic-bar">
                        <span className="topic-bar-fill" style={{ width: `${(t.count / topics[0].count) * 100}%`, background: BAR_COLOURS[i % BAR_COLOURS.length] }} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <div className="dash-grid">
        <section className="card" aria-labelledby="recent-h">
          <div className="card-head">
            <div className="card-head-left">
              <IconChip icon="clock" tone="peach" size={30} />
              <h2 id="recent-h" className="section-title">
                Recent documents
              </h2>
            </div>
            <Link to="/app/library">View library</Link>
          </div>
          {docs.length === 0 ? (
            <p className="card-body soft">Nothing here yet. Upload a PDF to get started.</p>
          ) : (
            <ul className="doc-rows" role="list">
              {docs.slice(0, 6).map((d) => (
                <li key={d.id}>
                  <Link to={`/app/library/${d.id}`} className="doc-row">
                    <Cover id={d.id} width={40} fixedRatio={1.3} />
                    <span className="doc-row-title">
                      <strong>{title(d.filename)}</strong>
                      <span>{d.sample ? "Sample document" : "Uploaded by you"}</span>
                    </span>
                    <span className="doc-row-meta num">{fmt(d.pageCount)} pages</span>
                    <span className="doc-row-meta">{relativeDate(d.addedAt)}</span>
                    <Icon name="arrow" size={16} className="doc-row-go" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="side-stack">
          <section className="card" aria-labelledby="add-h">
            <div className="card-head">
              <div className="card-head-left">
                <IconChip icon="upload" tone="sage" size={30} />
                <h2 id="add-h" className="section-title">
                  Add documents
                </h2>
              </div>
            </div>
            <div className="card-body">
              <UploadDrop />
            </div>
          </section>
          {recent.length > 0 && (
            <section className="card" aria-labelledby="searches-h">
              <div className="card-head">
                <div className="card-head-left">
                  <IconChip icon="search" tone="blush" size={30} />
                  <h2 id="searches-h" className="section-title">
                    Recent searches
                  </h2>
                </div>
              </div>
              <ul className="recent-list card-body" role="list">
                {recent.slice(0, 5).map((r) => (
                  <li key={r}>
                    <Link to={`/app/search?q=${encodeURIComponent(r)}`}>
                      <Icon name="clock" size={15} />
                      {r}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
