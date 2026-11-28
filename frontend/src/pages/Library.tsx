import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DocCard from "../components/DocCard";
import IconChip from "../components/IconChip";
import Cover from "../components/Cover";
import UploadDrop from "../components/UploadDrop";
import Icon from "../components/Icon";
import { useLibrary, useToast } from "../lib/store";
import { bytes, fmt, relativeDate, title } from "../lib/format";
import { contentWords, keywordsByDoc, topTerms } from "../lib/text";
import type { Doc } from "../lib/types";

type View = "wall" | "list";
type Sort = "newest" | "title" | "longest";

function readView(): View {
  try {
    return localStorage.getItem("findwise.libraryView") === "list" ? "list" : "wall";
  } catch {
    return "wall";
  }
}

export default function Library() {
  const { docs, remove, loading } = useLibrary();
  const toast = useToast();
  const [view, setViewState] = useState<View>(readView);
  const [sort, setSort] = useState<Sort>("newest");
  const [filter, setFilter] = useState("");
  const [topic, setTopic] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const setView = (v: View) => {
    setViewState(v);
    try {
      localStorage.setItem("findwise.libraryView", v);
    } catch {
      /* not essential */
    }
  };

  const topics = useMemo(() => topTerms(docs, 8).filter((t) => t.docs > 1 || docs.length < 3), [docs]);
  const tagsByDoc = useMemo(() => keywordsByDoc(docs, 3), [docs]);
  const pages = docs.reduce((n, d) => n + d.pageCount, 0);
  const wordsByDoc = useMemo(() => new Map(docs.map((d) => [d.id, new Set(contentWords(d.text))])), [docs]);

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    let list = f ? docs.filter((d) => d.filename.toLowerCase().includes(f)) : [...docs];
    if (topic) list = list.filter((d) => wordsByDoc.get(d.id)?.has(topic));
    if (sort === "title") list.sort((a, b) => a.filename.localeCompare(b.filename));
    if (sort === "longest") list.sort((a, b) => b.wordCount - a.wordCount);
    return list;
  }, [docs, filter, sort, topic, wordsByDoc]);

  const doRemove = async (d: Doc) => {
    try {
      await remove(d.id);
      setConfirming(null);
      toast(`Removed ${d.filename}.`);
    } catch {
      /* the store already showed the error */
    }
  };

  return (
    <div className="library">
      <header className="lib-hero">
        <div>
          <h1 className="page-title">Library</h1>
          <div className="lib-stats">
            <span className="stat-pill">
              <IconChip icon="doc" tone="lavender" size={24} />
              {loading ? "Loading…" : `${fmt(docs.length)} ${docs.length === 1 ? "document" : "documents"}`}
            </span>
            <span className="stat-pill">
              <IconChip icon="pages" tone="peach" size={24} />
              {fmt(pages)} pages
            </span>
            <span className="stat-pill">
              <IconChip icon="layers" tone="sage" size={24} />
              {fmt(topics.length)} shared topics
            </span>
          </div>
        </div>
        <button className="btn btn-primary btn-lg" onClick={() => setAdding((a) => !a)} aria-expanded={adding}>
          <Icon name={adding ? "close" : "upload"} size={16} />
          {adding ? "Close" : "Add PDFs"}
        </button>
      </header>

      {adding && (
        <div className="lib-add">
          <UploadDrop />
        </div>
      )}

      {topics.length > 0 && (
        <div className="lib-topics" role="group" aria-label="Filter by topic">
          <button type="button" className="tag" aria-pressed={!topic} onClick={() => setTopic("")}>
            Everything
          </button>
          {topics.map((t) => (
            <button key={t.term} type="button" className="tag" aria-pressed={topic === t.term} onClick={() => setTopic(topic === t.term ? "" : t.term)}>
              {t.term}
            </button>
          ))}
        </div>
      )}

      <div className="card lib-toolbar">
        <label className="lib-filter">
          <span className="sr-only">Filter by name</span>
          <Icon name="search" size={16} />
          <input className="input" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by name" />
        </label>
        <label className="lib-sort">
          <span className="label">Sort</span>
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="newest">Newest first</option>
            <option value="title">Title</option>
            <option value="longest">Longest first</option>
          </select>
        </label>
        <div className="segmented" role="group" aria-label="Layout">
          <button type="button" aria-pressed={view === "wall"} onClick={() => setView("wall")}>
            <Icon name="grid" size={15} /> Grid
          </button>
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
            <Icon name="list" size={15} /> List
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="empty">
          <h2>{docs.length ? "Nothing matches" : "Your library is empty"}</h2>
          <p className="soft">{docs.length ? "Clear the filters to see every document." : "Add a PDF and it will appear here with its own cover."}</p>
          {docs.length > 0 ? (
            <button
              className="btn btn-quiet"
              onClick={() => {
                setFilter("");
                setTopic("");
              }}
            >
              Clear filters
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              Add PDFs
            </button>
          )}
        </div>
      ) : view === "wall" ? (
        <div className="doc-grid">
          {shown.map((d) => (
            <DocCard key={d.id} doc={d} tags={(tagsByDoc.get(d.id) ?? []).map((k) => k.term)} />
          ))}
        </div>
      ) : (
        <div className="lib-table-wrap card">
          <table className="lib-table">
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col" className="r">
                  Pages
                </th>
                <th scope="col" className="r">
                  Words
                </th>
                <th scope="col">Added</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link to={`/app/library/${d.id}`} className="lib-title">
                      <Cover id={d.id} width={44} className="lib-thumb" fixedRatio={1.3} />
                      <span>
                        {title(d.filename)}
                        <span className="lib-sub">
                          {d.sample ? "Sample" : bytes(d.sizeBytes)}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="r num">{fmt(d.pageCount)}</td>
                  <td className="r num">{fmt(d.wordCount)}</td>
                  <td className="soft">{relativeDate(d.addedAt)}</td>
                  <td className="r">
                    {confirming === d.id ? (
                      <span className="lib-confirm">
                        <button className="btn btn-danger" onClick={() => doRemove(d)}>
                          Remove
                        </button>
                        <button className="btn btn-text" onClick={() => setConfirming(null)}>
                          Keep
                        </button>
                      </span>
                    ) : (
                      <button className="btn btn-text" onClick={() => setConfirming(d.id)} aria-label={`Remove ${d.filename}`}>
                        <Icon name="trash" size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
