import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon";
import Cover from "./Cover";
import { useLibrary } from "../lib/store";
import { title } from "../lib/format";

interface Item {
  id: string;
  group: "Ask and search" | "Documents" | "Go to" | "Actions";
  label: string;
  hint?: string;
  icon?: string;
  docId?: string;
  run: () => void;
}

export const PALETTE_EVENT = "findwise:palette";
export const UPLOAD_EVENT = "findwise:upload";

export function openPalette() {
  window.dispatchEvent(new Event(PALETTE_EVENT));
}

/** ⌘K / Ctrl+K: jump to any page or document, search, or ask a question. */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const { docs } = useLibrary();
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(PALETTE_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      lastFocus.current = document.activeElement as HTMLElement;
      setQ("");
      setIndex(0);
      requestAnimationFrame(() => input.current?.focus());
    } else {
      lastFocus.current?.focus?.();
    }
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const go = (to: string) => () => navigate(to);
    const v = q.trim();
    const lower = v.toLowerCase();
    const out: Item[] = [];
    if (v) {
      out.push(
        { id: "ask", group: "Ask and search", label: `Ask: “${v}”`, hint: "Answer with citations", icon: "sparkle", run: go(`/app/search?mode=ask&q=${encodeURIComponent(v)}`) },
        { id: "search", group: "Ask and search", label: `Search passages for “${v}”`, icon: "search", run: go(`/app/search?q=${encodeURIComponent(v)}`) },
      );
    }
    const matches = docs.filter((d) => !v || d.filename.toLowerCase().includes(lower)).slice(0, v ? 6 : 4);
    for (const d of matches) {
      out.push({ id: `doc-${d.id}`, group: "Documents", label: title(d.filename), hint: `${d.pageCount} pages`, docId: d.id, run: go(`/app/library/${d.id}`) });
    }
    const pages: [string, string, string][] = [
      ["Desk", "/app", "desk"],
      ["Library", "/app/library", "library"],
      ["Search", "/app/search", "search"],
      ["Connections", "/app/graph", "graph"],
      ["Insights", "/app/analytics", "chart"],
      ["Settings", "/app/settings", "settings"],
    ];
    for (const [label, to, icon] of pages)
      if (!v || label.toLowerCase().includes(lower)) out.push({ id: `go-${to}`, group: "Go to", label, icon, run: go(to) });
    if (!v || "upload add pdf".includes(lower))
      out.push({ id: "upload", group: "Actions", label: "Upload PDFs", icon: "upload", run: () => window.dispatchEvent(new Event(UPLOAD_EVENT)) });
    return out;
  }, [q, docs, navigate]);

  useEffect(() => setIndex(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!open) return null;

  const choose = (item: Item | undefined) => {
    if (!item) return;
    setOpen(false);
    item.run();
  };

  let lastGroup = "";
  return (
    <div className="palette-backdrop" onMouseDown={() => setOpen(false)}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-input">
          <Icon name="search" size={18} />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ask a question, find a document, or go to a page…"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[index] ? `pal-${items[index].id}` : undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(i + 1, items.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(items[index]);
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
          />
          <kbd>esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" className="palette-list" ref={listRef}>
          {items.length === 0 && <li className="palette-empty">No matches. Press Enter to search anyway.</li>}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <li key={item.id} role="presentation">
                {header && <p className="palette-group">{header}</p>}
                <div
                  id={`pal-${item.id}`}
                  role="option"
                  aria-selected={i === index}
                  data-index={i}
                  className="palette-item"
                  onMouseMove={() => setIndex(i)}
                  onClick={() => choose(item)}
                >
                  {item.docId ? (
                    <Cover id={item.docId} width={40} fixedRatio={1.3} className="palette-cover" />
                  ) : (
                    <span className={`palette-icon ${item.icon === "sparkle" ? "palette-icon-ask" : ""}`}>
                      <Icon name={item.icon ?? "arrow"} size={16} />
                    </span>
                  )}
                  <span className="palette-label">{item.label}</span>
                  {item.hint && <span className="palette-hint">{item.hint}</span>}
                  {i === index && <Icon name="enter" size={15} className="palette-enter" />}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="palette-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> to open
          </span>
          <span>
            <kbd>{navigator.platform.includes("Mac") ? "⌘" : "Ctrl"}</kbd>
            <kbd>K</kbd> to toggle
          </span>
        </p>
      </div>
    </div>
  );
}
