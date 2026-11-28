import { Link } from "react-router-dom";
import Cover from "./Cover";
import type { Doc } from "../lib/types";
import { fmt, relativeDate, title } from "../lib/format";

/** A document as a pin: its cover, then its title and a little metadata. */
export default function Pin({ doc, compact = false, fixedRatio }: { doc: Doc; compact?: boolean; fixedRatio?: number }) {
  return (
    <Link to={`/app/library/${doc.id}`} className={`pin ${compact ? "pin-compact" : ""}`}>
      <span className="pin-art">
        <Cover id={doc.id} fixedRatio={fixedRatio} />
        {doc.sample && <span className="pin-flag">Sample</span>}
        <span className="pin-hover" aria-hidden="true">
          Open
        </span>
      </span>
      <span className="pin-title">{title(doc.filename)}</span>
      {!compact && (
        <span className="pin-meta">
          <span className="num">{fmt(doc.pageCount)} {doc.pageCount === 1 ? "page" : "pages"}</span>
          <span>{relativeDate(doc.addedAt)}</span>
        </span>
      )}
    </Link>
  );
}
