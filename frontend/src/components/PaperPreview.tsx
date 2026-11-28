import { Link } from "react-router-dom";
import type { Doc } from "../lib/types";
import { fmt, relativeDate, title } from "../lib/format";
import { paragraphs } from "../lib/text";

interface Props {
  doc: Doc;
  size?: "lg" | "md" | "sm";
  tilt?: number;
  lines?: number;
}

/** A document rendered as a small sheet of paper: its first lines, set like a page. */
export default function PaperPreview({ doc, size = "md", tilt = 0, lines }: Props) {
  const paras = paragraphs(doc.text);
  const take = lines ?? (size === "lg" ? 4 : size === "md" ? 2 : 1);
  const body = paras.slice(0, take);

  return (
    <Link
      to={`/app/library/${doc.id}`}
      className={`sheet sheet-${size} paper paper-fold`}
      style={tilt ? ({ "--tilt": `${tilt}deg` } as React.CSSProperties) : undefined}
    >
      <div className="sheet-head">
        <h3 className="sheet-title">{title(doc.filename)}</h3>
        {doc.sample && <span className="tag tag-outline">Sample</span>}
      </div>
      <div className="sheet-body" aria-hidden="true">
        {body.length ? body.map((p, i) => <p key={i}>{p}</p>) : <p className="soft">No text was found in this file.</p>}
      </div>
      <div className="sheet-meta">
        <span className="num">{fmt(doc.pageCount)} {doc.pageCount === 1 ? "page" : "pages"}</span>
        <span className="num">{fmt(doc.wordCount)} words</span>
        <span>{relativeDate(doc.addedAt)}</span>
      </div>
    </Link>
  );
}
