import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Cover from "../components/Cover";
import { useLibrary } from "../lib/store";
import { topTerms } from "../lib/text";
import { fmt, readingMinutes, title } from "../lib/format";

export default function Analytics() {
  const { docs } = useLibrary();
  const words = docs.reduce((n, d) => n + d.wordCount, 0);
  const pages = docs.reduce((n, d) => n + d.pageCount, 0);
  const terms = useMemo(() => topTerms(docs, 10), [docs]);
  const longest = [...docs].sort((a, b) => b.wordCount - a.wordCount)[0];
  const densest = [...docs].filter((d) => d.pageCount > 0).sort((a, b) => b.wordCount / b.pageCount - a.wordCount / a.pageCount)[0];

  if (docs.length === 0) {
    return (
      <div className="empty">
        <h2>Insights need a library</h2>
        <p className="soft">Add a few PDFs and Findwise will show how long they are, when you added them, and what they talk about.</p>
        <Link className="btn btn-primary" to="/app">
          Add a PDF
        </Link>
      </div>
    );
  }

  return (
    <div className="insights">
      <header className="page-head">
        <h1 className="page-title">Insights</h1>
      </header>

      <ul role="list" className="kpis">
        <li className="kpi kpi-a">
          <span className="kpi-n num">{fmt(docs.length)}</span>
          <span>{docs.length === 1 ? "document" : "documents"}</span>
        </li>
        <li className="kpi kpi-b">
          <span className="kpi-n num">{fmt(pages)}</span>
          <span>pages</span>
        </li>
        <li className="kpi kpi-c">
          <span className="kpi-n num">{fmt(words)}</span>
          <span>words read</span>
        </li>
        <li className="kpi kpi-d">
          <span className="kpi-n num">{fmt(readingMinutes(words))}</span>
          <span>minutes to read it all</span>
        </li>
      </ul>

      <p className="insights-summary display">
        Your library holds {fmt(docs.length)} {docs.length === 1 ? "document" : "documents"}, {fmt(pages)} pages and{" "}
        {fmt(words)} words, roughly {fmt(readingMinutes(words))} minutes of reading.
        {longest && docs.length > 1 && <> The longest is {title(longest.filename)}.</>}
      </p>

      <div className="insights-grid">
        <figure className="chart chart-wide">
          <figcaption>
            <h2 className="section-title">Length of each document</h2>
            <p className="soft">Words extracted from each PDF.</p>
          </figcaption>
          <LengthBars docs={docs} />
        </figure>

        <figure className="chart chart-terms">
          <figcaption>
            <h2 className="section-title">What your documents talk about</h2>
            <p className="soft">The most frequent meaningful words, and how many documents use each.</p>
          </figcaption>
          <TermDots terms={terms} total={docs.length} />
        </figure>

        <figure className="chart chart-weeks">
          <figcaption>
            <h2 className="section-title">Added over eight weeks</h2>
            <p className="soft">Documents added each week, this week on the right.</p>
          </figcaption>
          <WeekColumns dates={docs.map((d) => d.addedAt)} />
        </figure>

        <aside className="chart chart-notes">
          <h2 className="label">Worth knowing</h2>
          <dl>
            <div>
              <dt>Average length</dt>
              <dd className="num">{fmt(Math.round(words / docs.length))} words</dd>
            </div>
            {densest && (
              <div>
                <dt>Densest pages</dt>
                <dd>
                  {title(densest.filename)}, <span className="num">{fmt(Math.round(densest.wordCount / Math.max(densest.pageCount, 1)))}</span> words a page
                </dd>
              </div>
            )}
            {terms[0] && (
              <div>
                <dt>Most used word</dt>
                <dd>
                  <Link to={`/app/search?q=${encodeURIComponent(terms[0].term)}`}>{terms[0].term}</Link>, {fmt(terms[0].count)} times
                </dd>
              </div>
            )}
          </dl>
        </aside>
      </div>
    </div>
  );
}

function LengthBars({ docs }: { docs: ReturnType<typeof useLibrary>["docs"] }) {
  const rows = [...docs].sort((a, b) => b.wordCount - a.wordCount).slice(0, 10);
  const max = Math.max(...rows.map((d) => d.wordCount), 1);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <ul role="list" className="bars">
      {rows.map((d) => (
        <li key={d.id} onMouseEnter={() => setHover(d.id)} onMouseLeave={() => setHover(null)} className={hover && hover !== d.id ? "bars-dim" : ""}>
          <Link to={`/app/library/${d.id}`} className="bars-label">
            <Cover id={d.id} width={40} fixedRatio={1.3} className="bars-thumb" />
            <span>{title(d.filename)}</span>
          </Link>
          <span className="bars-track" aria-hidden="true">
            <span className="bars-fill" style={{ width: `${(d.wordCount / max) * 100}%` }} />
          </span>
          <span className="bars-value num">{fmt(d.wordCount)}</span>
        </li>
      ))}
    </ul>
  );
}

function TermDots({ terms, total }: { terms: { term: string; count: number; docs: number }[]; total: number }) {
  const max = Math.max(...terms.map((t) => t.count), 1);
  return (
    <ul role="list" className="dots">
      {terms.map((t) => (
        <li key={t.term}>
          <Link to={`/app/search?q=${encodeURIComponent(t.term)}`} className="dots-term">
            {t.term}
          </Link>
          <span className="dots-track" aria-hidden="true">
            <span className="dots-stem" style={{ width: `${(t.count / max) * 100}%` }} />
            <span className="dots-dot" style={{ left: `${(t.count / max) * 100}%` }} />
          </span>
          <span className="dots-meta num soft">
            {fmt(t.count)}
            <span className="dots-docs" title={`Used in ${t.docs} of ${total} documents`}>
              {Array.from({ length: Math.min(total, 6) }, (_, i) => (
                <i key={i} className={i < t.docs ? "on" : ""} />
              ))}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function WeekColumns({ dates }: { dates: string[] }) {
  const weeks = Array.from({ length: 8 }, () => 0);
  const now = Date.now();
  for (const d of dates) {
    const w = Math.floor((now - new Date(d).getTime()) / (7 * 86_400_000));
    if (w >= 0 && w < 8) weeks[7 - w]++;
  }
  const max = Math.max(...weeks, 1);
  const H = 120;
  return (
    <svg className="weeks" viewBox="0 0 320 160" role="img" aria-label={`Documents added per week, oldest first: ${weeks.join(", ")}`}>
      <line x1="0" x2="320" y1={H + 0.5} y2={H + 0.5} stroke="#D9C0B0" />
      {weeks.map((n, i) => {
        const h = (n / max) * (H - 18);
        const x = i * 40 + 8;
        return (
          <g key={i}>
            <title>{`${n} ${n === 1 ? "document" : "documents"}`}</title>
            <rect x={x} y={H - h} width="24" height={Math.max(h, n ? 2 : 0)} rx="1.5" fill={i === 7 ? "#A53860" : "#DCE8D5"} stroke={i === 7 ? "none" : "#A9C29C"} />
            {n > 0 && (
              <text x={x + 12} y={H - h - 6} textAnchor="middle" fontSize="12" fill="#450920" className="num">
                {n}
              </text>
            )}
            <text x={x + 12} y={H + 20} textAnchor="middle" fontSize="11" fill="#7A4A58">
              {i === 7 ? "Now" : `${7 - i}w`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
