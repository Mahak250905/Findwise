import { Link } from "react-router-dom";
import Cover, { coverTone } from "./Cover";
import Icon from "./Icon";
import type { Doc } from "../lib/types";
import { fmt, relativeDate, title } from "../lib/format";

/** A document in the library grid: its cover on a tinted stage, then the essentials. */
export default function DocCard({ doc, tags = [] }: { doc: Doc; tags?: string[] }) {
  const tone = coverTone(doc.id);
  return (
    <Link to={`/app/library/${doc.id}`} className="card doc-card">
      <span className="doc-card-art" style={{ background: `linear-gradient(160deg, ${tone.dark ? "#f6e3ea" : tone.bg}, #fff 140%)` }}>
        <Cover id={doc.id} width={220} fixedRatio={1.3} />
        {doc.sample && <span className="doc-card-flag">Sample</span>}
      </span>
      <span className="doc-card-body">
        <span className="doc-card-title">{title(doc.filename)}</span>
        <span className="doc-card-meta">
          <span>
            <Icon name="pages" size={13} /> <span className="num">{fmt(doc.pageCount)}</span> pages
          </span>
          <span>
            <Icon name="words" size={13} /> <span className="num">{fmt(doc.wordCount)}</span> words
          </span>
          <span>
            <Icon name="clock" size={13} /> {relativeDate(doc.addedAt)}
          </span>
        </span>
        {tags.length > 0 && (
          <span className="doc-card-tags">
            {tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </span>
        )}
      </span>
    </Link>
  );
}
