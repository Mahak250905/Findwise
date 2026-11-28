// Client for the Findwise FastAPI backend.
// In development Vite proxies /api/* to the backend (see vite.config.ts), so the
// session cookie is same-origin. For a deployed build, set VITE_API_URL and serve
// the API from the same site so the cookie is sent.

import type { Doc, User } from "./types";

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "/api";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const OFFLINE = "Couldn't reach the Findwise backend. Check that uvicorn is running, then try again.";

async function readError(res: Response): Promise<ApiError> {
  let detail = "";
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") detail = body.detail;
    else if (Array.isArray(body?.detail))
      detail = body.detail
        .map((d: { msg?: string }) => (d.msg ?? "").replace(/^Value error, /, ""))
        .filter(Boolean)
        .join(" ");
  } catch {
    /* response had no JSON body */
  }
  if (!detail) {
    // The Vite dev proxy answers 500 with an empty body when it can't reach the backend.
    detail = [500, 502, 503, 504].includes(res.status) ? OFFLINE : `The server responded with ${res.status}.`;
  }
  return new ApiError(res.status, detail);
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
      ...init,
      headers: init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json", ...init.headers } : init.headers,
    });
  } catch {
    throw new ApiError(0, OFFLINE);
  }
  if (!res.ok) throw await readError(res);
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/* ---------- Health ---------- */

export const getHealth = () => request<{ status: string; app: string }>("/health", {}, 4000);

/* ---------- Accounts ---------- */

export const getMe = () => request<User>("/auth/me", {}, 6000);
export const signup = (name: string, email: string, password: string) =>
  request<User>("/auth/signup", { method: "POST", body: JSON.stringify({ name, email, password }) });
export const login = (email: string, password: string) =>
  request<User>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
export const logout = () => request<void>("/auth/logout", { method: "POST" });
export const updateMe = (name: string) => request<User>("/auth/me", { method: "PATCH", body: JSON.stringify({ name }) });

/* ---------- Documents ---------- */

interface ApiDoc {
  id: number;
  filename: string;
  page_count: number;
  word_count: number;
  size_bytes: number;
  text: string;
  created_at: string;
  sample: boolean;
}

const toDoc = (d: ApiDoc): Doc => ({
  id: String(d.id),
  filename: d.filename,
  pageCount: d.page_count,
  wordCount: d.word_count,
  sizeBytes: d.size_bytes,
  text: d.text,
  // SQLite stores UTC without a zone marker in some rows; make it explicit.
  addedAt: /Z|[+-]\d\d:?\d\d$/.test(d.created_at) ? d.created_at : `${d.created_at}Z`,
  sample: d.sample,
});

export const listDocuments = async () => (await request<ApiDoc[]>("/documents")).map(toDoc);
export const deleteDocument = (id: string) => request<void>(`/documents/${encodeURIComponent(id)}`, { method: "DELETE" });

/** Checks the obvious problems before sending, so people get instant feedback. */
export function validatePdf(file: File): string | null {
  const isPdf = file.name.toLowerCase().endsWith(".pdf") && (file.type === "application/pdf" || file.type === "");
  if (!isPdf) return `${file.name} isn't a PDF. Findwise reads PDF files for now.`;
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > MAX_UPLOAD_BYTES) return `${file.name} is larger than 10 MB.`;
  return null;
}

export async function uploadDocument(file: File): Promise<Doc> {
  const body = new FormData();
  // The backend checks for an exact application/pdf content type.
  const blob = file.type === "application/pdf" ? file : new File([file], file.name, { type: "application/pdf" });
  body.append("file", blob, file.name);
  return toDoc(await request<ApiDoc>("/documents/upload", { method: "POST", body }, 120_000));
}

export interface Page {
  number: number;
  text: string;
}
export const getDocument = async (id: string) => {
  const d = await request<ApiDoc & { pages: Page[] }>(`/documents/${encodeURIComponent(id)}`);
  return { doc: toDoc(d), pages: d.pages };
};
export const addSamples = () => request<{ added: number }>("/documents/samples", { method: "POST" });
export const removeSamples = () => request<{ removed: number }>("/documents/samples", { method: "DELETE" });

/* ---------- Search and answers ---------- */

export interface SearchHit {
  document_id: number;
  filename: string;
  page: number;
  text: string;
  score: number;
  matched_by: ("keyword" | "meaning")[];
  n?: number;
}
export interface SearchResponse {
  query: string;
  mode: "hybrid" | "keyword";
  terms: string[];
  results: SearchHit[];
}
export interface AskResponse {
  question: string;
  mode: "hybrid" | "keyword";
  terms: string[];
  sources: (SearchHit & { n: number })[];
  answer: string | null;
  cited: number[];
  status: "answered" | "ai_off" | "no_sources";
}
export interface Capabilities {
  semantic_search: boolean;
  ai_answers: boolean;
}

export const searchPassages = (q: string, documentId?: string) =>
  request<SearchResponse>(`/search?${new URLSearchParams({ q, limit: "24", ...(documentId ? { document_id: documentId } : {}) })}`);
export const ask = (question: string, documentId?: string) =>
  request<AskResponse>(
    "/ask",
    { method: "POST", body: JSON.stringify({ question, document_id: documentId ? Number(documentId) : null }) },
    90_000,
  );
export const getCapabilities = () => request<Capabilities>("/capabilities");
