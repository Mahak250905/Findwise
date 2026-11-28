import { Link } from "react-router-dom";
import { SCHEMES } from "../lib/cover";
import { fmt } from "../lib/format";

const ORDER = [1, 0, 2, 4, 7, 5, 3, 6];

/** Colour blocks for the words a library talks about most. Each opens a search. */
export default function TopicTiles({ topics, max = 9 }: { topics: { term: string; docs: number; count: number }[]; max?: number }) {
  // One large tile plus a multiple of four (or two on phones) keeps the grid free of holes.
  const count = topics.length >= 9 ? Math.min(max, 9) : topics.length >= 5 ? 5 : Math.min(topics.length, 3);
  return (
    <ul role="list" className="topics">
      {topics.slice(0, count).map((t, i) => {
        const s = SCHEMES[ORDER[i % ORDER.length]];
        return (
          <li key={t.term} className={`topic ${i === 0 ? "topic-0" : ""}`} style={{ background: s.bg, color: s.ink }}>
            <Link to={`/app/search?q=${encodeURIComponent(t.term)}`}>
              <span className="topic-term">{t.term}</span>
              <span className="topic-count">
                {fmt(t.docs)} {t.docs === 1 ? "document" : "documents"}
              </span>
              <svg className="topic-mark" viewBox="0 0 40 40" aria-hidden="true">
                <circle cx={i % 2 ? 30 : 10} cy="30" r="18" fill={s.a} opacity=".9" />
                <circle cx={i % 2 ? 8 : 32} cy="8" r="6" fill={s.b} />
              </svg>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
