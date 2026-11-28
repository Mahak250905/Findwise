// Local text utilities: paragraphs, keywords and passage search.
// These run in the browser over text the backend has already extracted.
// When a search API exists on the backend, swap `searchLibrary` for a fetch.

import type { Doc } from "./types";

const STOP = new Set(
  `a about above after again against all also am an and any are aren't as at be because been before being below
between both but by can can't could did didn't do does doesn't doing don't down during each few for from further
had has have having he her here hers herself him himself his how i if in into is isn't it it's its itself just let's
me more most my myself no nor not of off on once only or other our ours ourselves out over own same she should so
some such than that that's the their theirs them themselves then there there's these they this those through to
too under until up very was we were what when where which while who whom why will with would you your yours
yourself yourselves may might must shall within upon per via etc e.g i.e one two three new use used using page
also people person thing things time times day days week weeks month months year years way ways part need needs zero four five six seven eight nine ten first second third however therefore thus well like make made many much every each each other s t`.split(/\s+/),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'’-]{1,}/g) ?? []).map((w) => w.replace(/['’]s$/, "").replace(/^-+|-+$/g, ""));
}

/** Folds simple plurals ("suppliers" -> "supplier") so topics aren't counted twice. */
function singular(w: string): string {
  if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && w.endsWith("s") && !/(ss|us|is|ous|ises)$/.test(w)) return w.slice(0, -1);
  return w;
}

export function contentWords(text: string): string[] {
  return tokenize(text)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map(singular)
    .filter((w) => !STOP.has(w));
}

/** Splits extracted PDF text into readable paragraphs. */
export function paragraphs(text: string): string[] {
  const blocks = text
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((b) => b.replace(/-\n(?=[a-z])/g, "").replace(/\s*\n\s*/g, " ").trim())
    .filter((b) => b.length > 0);

  // PDFs often lack blank lines; fall back to grouping sentences.
  if (blocks.length <= 1 && text.length > 600) {
    const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
    const out: string[] = [];
    let cur = "";
    for (const s of sentences) {
      cur += s;
      if (cur.length > 420) {
        out.push(cur.trim());
        cur = "";
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  return blocks;
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Top terms per document using TF-IDF across the library. */
export function keywordsByDoc(docs: Doc[], perDoc = 8): Map<string, { term: string; score: number }[]> {
  const tfs = new Map<string, Map<string, number>>();
  const df = new Map<string, number>();
  for (const d of docs) {
    const tf = new Map<string, number>();
    for (const w of contentWords(d.text)) tf.set(w, (tf.get(w) ?? 0) + 1);
    tfs.set(d.id, tf);
    for (const w of tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const n = Math.max(docs.length, 1);
  const out = new Map<string, { term: string; score: number }[]>();
  for (const d of docs) {
    const tf = tfs.get(d.id)!;
    const total = [...tf.values()].reduce((a, b) => a + b, 0) || 1;
    const scored = [...tf.entries()]
      .filter(([, c]) => c >= 2 || tf.size < 40)
      .map(([term, c]) => ({ term, score: (c / total) * (1 + Math.log((n + 1) / (df.get(term) ?? 1))) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, perDoc);
    out.set(d.id, scored);
  }
  return out;
}

export function topTerms(docs: Doc[], limit = 12): { term: string; count: number; docs: number }[] {
  const counts = new Map<string, number>();
  const inDocs = new Map<string, Set<string>>();
  for (const d of docs) {
    for (const w of contentWords(d.text)) {
      counts.set(w, (counts.get(w) ?? 0) + 1);
      if (!inDocs.has(w)) inDocs.set(w, new Set());
      inDocs.get(w)!.add(d.id);
    }
  }
  return [...counts.entries()]
    .map(([term, count]) => ({ term, count, docs: inDocs.get(term)!.size }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export interface Passage {
  doc: Doc;
  index: number; // paragraph index within the document
  text: string;
  score: number;
  matched: string[];
}

export function queryTerms(q: string): string[] {
  const t = tokenize(q).filter((w) => !STOP.has(w));
  return [...new Set(t.length ? t : tokenize(q))];
}

export function searchLibrary(docs: Doc[], q: string, limit = 20): Passage[] {
  const terms = queryTerms(q);
  if (!terms.length) return [];
  const phrase = q.trim().toLowerCase();
  const results: Passage[] = [];
  for (const doc of docs) {
    const paras = paragraphs(doc.text);
    paras.forEach((p, index) => {
      const words = tokenize(p);
      const matched = terms.filter((t) => words.some((w) => w === t || (t.length > 3 && w.startsWith(t))));
      if (!matched.length) return;
      let score = 0;
      for (const t of matched) score += words.filter((w) => w === t || w.startsWith(t)).length;
      score *= matched.length / terms.length; // reward covering every term
      if (phrase.length > 4 && p.toLowerCase().includes(phrase)) score *= 2;
      if (doc.filename.toLowerCase().includes(terms[0])) score *= 1.2;
      score /= Math.sqrt(Math.max(words.length, 20) / 20);
      results.push({ doc, index, text: p, score, matched });
    });
  }
  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Splits text into parts with match flags, for rendering <mark>s safely. */
export function highlight(text: string, terms: string[]): { text: string; hit: boolean }[] {
  if (!terms.length) return [{ text, hit: false }];
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`\\b(${escaped.join("|")})[a-z'’-]*`, "gi");
  const parts: { text: string; hit: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) parts.push({ text: text.slice(last, m.index), hit: false });
    parts.push({ text: m[0], hit: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}

/** Trims a long passage to a window around its first match. */
export function excerpt(text: string, terms: string[], max = 340): string {
  if (text.length <= max) return text;
  const lower = text.toLowerCase();
  const first = Math.min(...terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0), text.length);
  const start = Math.max(0, Math.min(first - 80, text.length - max));
  const slice = text.slice(start, start + max);
  return `${start > 0 ? "…" : ""}${slice.replace(/^\S*\s/, start > 0 ? "" : "$&")}${start + max < text.length ? "…" : ""}`;
}
