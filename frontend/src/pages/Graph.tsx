import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Icon from "../components/Icon";
import { useLibrary, useSettings } from "../lib/store";
import { keywordsByDoc } from "../lib/text";
import { coverUrl } from "../lib/cover";
import { fmt, title } from "../lib/format";

interface Node {
  id: string;
  kind: "doc" | "term";
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fixed?: boolean;
  docs: number; // for terms: how many documents use it
}
interface Edge {
  a: Node;
  b: Node;
  w: number;
}

const C = {
  paper: "#FFFDF9",
  peach: "#F9DBBD",
  lavender: "#E9E1F8",
  sage: "#DCE8D5",
  rose: "#DA627D",
  berry: "#A53860",
  ink: "#450920",
  soft: "#7A4A58",
  edge: "#EAD9CC",
};

function buildGraph(docs: ReturnType<typeof useLibrary>["docs"]) {
  const kw = keywordsByDoc(docs, 16);
  const nodes = new Map<string, Node>();
  const edges: Edge[] = [];
  const termDocs = new Map<string, number>();
  for (const d of docs) for (const k of kw.get(d.id) ?? []) termDocs.set(k.term, (termDocs.get(k.term) ?? 0) + 1);

  docs.forEach((d, i) => {
    const a = (i / Math.max(docs.length, 1)) * Math.PI * 2;
    nodes.set(d.id, { id: d.id, kind: "doc", label: title(d.filename), x: Math.cos(a) * 220, y: Math.sin(a) * 160, vx: 0, vy: 0, r: 15, docs: 1 });
  });
  for (const d of docs) {
    const dn = nodes.get(d.id)!;
    (kw.get(d.id) ?? []).forEach((k, j) => {
      const shared = termDocs.get(k.term)!;
      if (shared < 2 && j > 2) return; // shared terms always; single-document terms only the strongest three
      const id = `t:${k.term}`;
      if (!nodes.has(id)) {
        nodes.set(id, {
          id,
          kind: "term",
          label: k.term,
          x: dn.x + Math.cos(j * 1.3) * 70,
          y: dn.y + Math.sin(j * 1.3) * 70,
          vx: 0,
          vy: 0,
          r: 5 + Math.min(shared, 4) * 2.2,
          docs: shared,
        });
      }
      edges.push({ a: dn, b: nodes.get(id)!, w: k.score });
    });
  }
  return { nodes: [...nodes.values()], edges };
}

function tick(nodes: Node[], edges: Edge[], alpha: number) {
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d2 = dx * dx + dy * dy;
      if (d2 < 1) {
        dx = Math.random() - 0.5;
        dy = Math.random() - 0.5;
        d2 = 1;
      }
      const strength = (a.kind === "doc" && b.kind === "doc" ? 11000 : 1600) / d2;
      const d = Math.sqrt(d2);
      const fx = (dx / d) * strength * alpha;
      const fy = (dy / d) * strength * alpha;
      a.vx -= fx;
      a.vy -= fy;
      b.vx += fx;
      b.vy += fy;
    }
  }
  for (const e of edges) {
    const dx = e.b.x - e.a.x;
    const dy = e.b.y - e.a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const rest = e.b.docs > 1 ? 120 : 70;
    const k = ((d - rest) / d) * 0.06 * alpha;
    e.a.vx += dx * k;
    e.a.vy += dy * k;
    e.b.vx -= dx * k;
    e.b.vy -= dy * k;
  }
  for (const n of nodes) {
    n.vx -= n.x * 0.004 * alpha;
    n.vy -= n.y * 0.006 * alpha;
    if (n.fixed) {
      n.vx = n.vy = 0;
      continue;
    }
    n.vx *= 0.82;
    n.vy *= 0.82;
    n.x += n.vx;
    n.y += n.vy;
  }
}

export default function Graph() {
  const { docs } = useLibrary();
  const { settings, update, reduceMotion } = useSettings();
  const [params] = useSearchParams();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const graph = useMemo(() => buildGraph(docs), [docs]);
  const [selected, setSelected] = useState<string | null>(params.get("focus"));
  const [hover, setHover] = useState<string | null>(null);
  const view = useRef({ x: 0, y: 0, k: 1 });
  const alpha = useRef(1);
  const raf = useRef(0);
  const drawRef = useRef<() => void>(() => {});

  // Each document node is drawn as its own little cover.
  const covers = useMemo(() => {
    const m = new Map<string, HTMLImageElement>();
    for (const d of docs) {
      const img = new Image();
      img.onload = () => drawRef.current();
      img.src = coverUrl(d.id, 96);
      m.set(d.id, img);
    }
    return m;
  }, [docs]);

  const neighbours = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const e of graph.edges) {
      if (!m.has(e.a.id)) m.set(e.a.id, new Set());
      if (!m.has(e.b.id)) m.set(e.b.id, new Set());
      m.get(e.a.id)!.add(e.b.id);
      m.get(e.b.id)!.add(e.a.id);
    }
    return m;
  }, [graph]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const { x: vx, y: vy, k } = view.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.translate(w / 2 + vx, h / 2 + vy);
    ctx.scale(k, k);

    const focus = hover ?? selected;
    const near = focus ? neighbours.get(focus) ?? new Set<string>() : null;
    const isLit = (id: string) => !near || id === focus || near.has(id);

    // threads
    for (const e of graph.edges) {
      const lit = focus && (e.a.id === focus || e.b.id === focus);
      const mx = (e.a.x + e.b.x) / 2;
      const my = (e.a.y + e.b.y) / 2 + 14;
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.quadraticCurveTo(mx, my, e.b.x, e.b.y);
      ctx.strokeStyle = lit ? C.berry : C.rose;
      ctx.globalAlpha = lit ? 0.9 : focus ? 0.12 : 0.38;
      ctx.lineWidth = (lit ? 1.6 : 1) / Math.sqrt(k);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const labels = settings.graphLabels;
    // terms first, documents on top
    for (const n of [...graph.nodes].sort((a) => (a.kind === "doc" ? 1 : -1))) {
      const lit = isLit(n.id);
      ctx.globalAlpha = lit ? 1 : 0.28;
      if (n.kind === "doc") {
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(((n.id.length % 7) - 3) * 0.03);
        ctx.shadowColor = "rgba(69,9,32,0.16)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        const img = covers.get(n.id);
        ctx.fillStyle = C.peach;
        ctx.fillRect(-17, -22, 34, 44);
        ctx.shadowColor = "transparent";
        if (img?.complete && img.naturalWidth) {
          const scale = Math.max(34 / img.naturalWidth, 44 / img.naturalHeight);
          const iw = img.naturalWidth * scale;
          const ih = img.naturalHeight * scale;
          ctx.save();
          ctx.beginPath();
          ctx.rect(-17, -22, 34, 44);
          ctx.clip();
          ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
          ctx.restore();
        }
        ctx.strokeStyle = n.id === selected ? C.berry : "rgba(69,9,32,0.18)";
        ctx.lineWidth = n.id === selected ? 2.5 : 1;
        ctx.strokeRect(-17, -22, 34, 44);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.docs > 1 ? C.lavender : C.sage;
        ctx.fill();
        ctx.lineWidth = n.id === selected ? 2 : 1;
        ctx.strokeStyle = n.id === selected ? C.berry : n.docs > 1 ? "#B9A6DE" : "#A9C29C";
        ctx.stroke();
      }

      const showLabel =
        n.id === focus ||
        (near?.has(n.id) ?? false) ||
        labels === "all" ||
        (labels === "documents" && (n.kind === "doc" || n.docs > 1));
      if (showLabel && lit) {
        const size = (n.kind === "doc" ? 15 : 12.5) / k;
        ctx.font = n.kind === "doc" ? `400 ${size}px "Instrument Serif", Georgia, serif` : `500 ${size}px "DM Sans Variable", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        const y = n.y + (n.kind === "doc" ? 26 + 4 / k : n.r + 4 / k);
        const text = n.label.length > 34 ? `${n.label.slice(0, 32)}…` : n.label;
        ctx.lineWidth = 4 / k;
        ctx.strokeStyle = "rgba(255,249,243,0.9)";
        ctx.strokeText(text, n.x, y);
        ctx.fillStyle = n.kind === "doc" ? C.ink : C.soft;
        ctx.fillText(text, n.x, y);
      }
    }
    ctx.globalAlpha = 1;
  }, [graph, hover, selected, neighbours, settings.graphLabels, covers]);

  drawRef.current = draw;

  const fit = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !graph.nodes.length) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const wide = w > 900;
    const availW = w - (wide ? 380 : 40);
    const availH = h - (wide ? 260 : 80);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const n of graph.nodes) {
      x0 = Math.min(x0, n.x - 60); x1 = Math.max(x1, n.x + 60);
      y0 = Math.min(y0, n.y - 30); y1 = Math.max(y1, n.y + 40);
    }
    const k = Math.min(1.35, Math.max(0.4, Math.min(availW / (x1 - x0), availH / (y1 - y0))));
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    view.current = { k, x: -cx * k - (wide ? 170 : 0), y: -cy * k + (wide ? 50 : 0) };
  }, [graph]);
  const fitted = useRef(false);

  // simulation loop
  const kick = useCallback(
    (amount = 0.6) => {
      alpha.current = Math.max(alpha.current, amount);
      if (reduceMotion) {
        for (let i = 0; i < 260 && alpha.current > 0.01; i++) {
          tick(graph.nodes, graph.edges, alpha.current);
          alpha.current *= 0.985;
        }
        if (!fitted.current) {
          fitted.current = true;
          fit();
        }
        drawRef.current();
        return;
      }
      if (raf.current) return;
      const step = () => {
        tick(graph.nodes, graph.edges, alpha.current);
        alpha.current *= 0.985;
        // settle quietly off-screen for a moment, then frame the result
        if (!fitted.current && alpha.current < 0.35) {
          fitted.current = true;
          fit();
        }
        drawRef.current();
        raf.current = alpha.current > 0.01 ? requestAnimationFrame(step) : 0;
      };
      raf.current = requestAnimationFrame(step);
    },
    [graph, reduceMotion, fit],
  );

  useEffect(() => {
    fitted.current = false;
    alpha.current = 1;
    // pre-settle so the first frame is already composed
    for (let i = 0; i < 90; i++) {
      tick(graph.nodes, graph.edges, alpha.current);
      alpha.current *= 0.985;
    }
    kick(1);
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [kick]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const ro = new ResizeObserver(() => drawRef.current());
    if (wrapRef.current) ro.observe(wrapRef.current);
    // redraw once web fonts arrive so labels use the right faces
    document.fonts?.ready.then(() => drawRef.current());
    return () => ro.disconnect();
  }, []);

  // pointer: hover, drag nodes, pan background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let drag: { node?: Node; sx: number; sy: number; vx: number; vy: number; moved: boolean } | null = null;

    const toWorld = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const { x, y, k } = view.current;
      return { x: (e.clientX - r.left - r.width / 2 - x) / k, y: (e.clientY - r.top - r.height / 2 - y) / k };
    };
    const hit = (p: { x: number; y: number }) => {
      let best: Node | undefined;
      let bestD = Infinity;
      for (const n of graph.nodes) {
        const d = Math.hypot(n.x - p.x, n.y - p.y) - (n.kind === "doc" ? 24 : n.r + 4);
        if (d < 0 && d < bestD) {
          best = n;
          bestD = d;
        }
      }
      return best;
    };

    const down = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      const node = hit(toWorld(e));
      drag = { node, sx: e.clientX, sy: e.clientY, vx: view.current.x, vy: view.current.y, moved: false };
      if (node) node.fixed = true;
    };
    const move = (e: PointerEvent) => {
      if (!drag) {
        const n = hit(toWorld(e));
        setHover(n?.id ?? null);
        canvas.style.cursor = n ? "pointer" : "grab";
        return;
      }
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 3) drag.moved = true;
      if (drag.node) {
        const p = toWorld(e);
        drag.node.x = p.x;
        drag.node.y = p.y;
        kick(0.3);
        if (reduceMotion) drawRef.current();
      } else {
        canvas.style.cursor = "grabbing";
        view.current.x = drag.vx + e.clientX - drag.sx;
        view.current.y = drag.vy + e.clientY - drag.sy;
        drawRef.current();
      }
    };
    const up = () => {
      if (!drag) return;
      if (drag.node) {
        drag.node.fixed = false;
        if (!drag.moved) setSelected(drag.node.id);
      } else if (!drag.moved) setSelected(null);
      drag = null;
      canvas.style.cursor = "grab";
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = view.current;
      const next = Math.min(2.6, Math.max(0.35, v.k * Math.exp(-e.deltaY * 0.0015)));
      const r = canvas.getBoundingClientRect();
      const cx = e.clientX - r.left - r.width / 2;
      const cy = e.clientY - r.top - r.height / 2;
      v.x = cx - ((cx - v.x) * next) / v.k;
      v.y = cy - ((cy - v.y) * next) / v.k;
      v.k = next;
      drawRef.current();
    };
    const leave = () => setHover(null);

    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("wheel", wheel);
    };
  }, [graph, kick, reduceMotion]);

  const zoom = (f: number) => {
    const v = view.current;
    v.k = Math.min(2.6, Math.max(0.35, v.k * f));
    v.x *= f;
    v.y *= f;
    drawRef.current();
  };
  const reset = () => {
    fit();
    drawRef.current();
  };

  const sel = graph.nodes.find((n) => n.id === selected);
  const selDoc = sel?.kind === "doc" ? docs.find((d) => d.id === sel.id) : undefined;
  const selNeighbours = sel ? [...(neighbours.get(sel.id) ?? [])].map((id) => graph.nodes.find((n) => n.id === id)!).filter(Boolean) : [];
  const relatedDocs = useMemo(() => {
    if (!sel || sel.kind !== "doc") return [];
    const viaTerms = [...(neighbours.get(sel.id) ?? [])];
    const counts = new Map<string, number>();
    for (const t of viaTerms) for (const d of neighbours.get(t) ?? []) if (d !== sel.id) counts.set(d, (counts.get(d) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ node: graph.nodes.find((x) => x.id === id)!, n }));
  }, [sel, neighbours, graph]);

  return (
    <div className="graph" ref={wrapRef}>
      <canvas ref={canvasRef} className="graph-canvas" aria-label="Map of documents and the terms they share. Use the list in the side panel to explore with a keyboard." role="img" />

      <header className="graph-head">
        <h1 className="page-title">Connections</h1>
        <p className="soft">
          Each cover is a document. Lavender circles are ideas shared between documents; sage ones belong to just one. Drag to
          rearrange, scroll to zoom.
        </p>
      </header>

      <div className="graph-controls" role="group" aria-label="Map controls">
        <button className="btn btn-quiet" onClick={() => zoom(1.2)} aria-label="Zoom in">
          +
        </button>
        <button className="btn btn-quiet" onClick={() => zoom(1 / 1.2)} aria-label="Zoom out">
          −
        </button>
        <button className="btn btn-quiet" onClick={reset} aria-label="Reset view">
          <Icon name="reset" size={16} />
        </button>
        <label className="graph-labels">
          <span className="sr-only">Labels</span>
          <select className="select" value={settings.graphLabels} onChange={(e) => update({ graphLabels: e.target.value as typeof settings.graphLabels })}>
            <option value="documents">Label documents and shared terms</option>
            <option value="all">Label everything</option>
            <option value="hover">Label on hover only</option>
          </select>
        </label>
      </div>

      <aside className="graph-panel paper" aria-label="Details">
        {!sel && (
          <>
            <h2 className="section-title">Browse</h2>
            <p className="soft graph-panel-sub">
              {fmt(docs.length)} documents joined by {fmt(graph.nodes.filter((n) => n.kind === "term" && n.docs > 1).length)} shared terms.
            </p>
            <ul role="list" className="graph-browse">
              {graph.nodes
                .filter((n) => n.kind === "doc")
                .map((n) => (
                  <li key={n.id}>
                    <button type="button" onClick={() => setSelected(n.id)} onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}>
                      <span className="graph-swatch graph-swatch-doc" aria-hidden="true" />
                      {n.label}
                    </button>
                  </li>
                ))}
            </ul>
          </>
        )}

        {sel && (
          <>
            <button className="btn btn-text graph-close" onClick={() => setSelected(null)}>
              <Icon name="back" size={14} /> All documents
            </button>
            <h2 className="section-title">{sel.label}</h2>
            {selDoc && (
              <>
                <p className="soft graph-panel-sub">
                  {fmt(selDoc.pageCount)} pages, {fmt(selDoc.wordCount)} words
                </p>
                <h3 className="label">Its main terms</h3>
                <ul role="list" className="graph-chips">
                  {selNeighbours.map((n) => (
                    <li key={n.id}>
                      <button type="button" className={`tag ${n.docs > 1 ? "tag-term" : "tag-ok"}`} onClick={() => setSelected(n.id)}>
                        {n.label}
                      </button>
                    </li>
                  ))}
                </ul>
                {relatedDocs.length > 0 && (
                  <>
                    <h3 className="label">Shares terms with</h3>
                    <ul role="list" className="graph-browse">
                      {relatedDocs.map(({ node, n }) => (
                        <li key={node.id}>
                          <button type="button" onClick={() => setSelected(node.id)}>
                            <span className="graph-swatch graph-swatch-doc" aria-hidden="true" />
                            {node.label}
                            <span className="soft num graph-n">{n}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <Link className="btn btn-primary graph-open" to={`/app/library/${selDoc.id}`}>
                  Open document
                </Link>
              </>
            )}
            {sel.kind === "term" && (
              <>
                <p className="soft graph-panel-sub">
                  A key term in {sel.docs} {sel.docs === 1 ? "document" : "documents"}.
                </p>
                <ul role="list" className="graph-browse">
                  {selNeighbours.map((n) => (
                    <li key={n.id}>
                      <button type="button" onClick={() => setSelected(n.id)}>
                        <span className="graph-swatch graph-swatch-doc" aria-hidden="true" />
                        {n.label}
                      </button>
                    </li>
                  ))}
                </ul>
                <Link className="btn btn-primary graph-open" to={`/app/search?q=${encodeURIComponent(sel.label)}`}>
                  Search for “{sel.label}”
                </Link>
              </>
            )}
          </>
        )}
      </aside>

      {docs.length === 0 && (
        <div className="graph-empty">
          <p>Add a few documents and their connections will appear here.</p>
          <Link className="btn btn-primary" to="/app">
            Add a PDF
          </Link>
        </div>
      )}
    </div>
  );
}
