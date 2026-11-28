import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as api from "./api";
import { ApiError } from "./api";
import type { Doc, Settings, User } from "./types";

/* ---------- Safe storage (per-browser conveniences only) ---------- */

function load<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function loadArray<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable; not essential */
  }
}

/* ---------- Toasts ---------- */

interface Toast {
  id: number;
  message: string;
  tone: "info" | "error";
}
const ToastCtx = createContext<(message: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (message: string, tone: Toast["tone"] = "info") => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-2), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), tone === "error" ? 7000 : 4000);
    },
    [dismiss],
  );
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone === "error" ? "toast-error" : ""}`}>
            <span>{t.message}</span>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Settings ---------- */

const DEFAULT_SETTINGS: Settings = { motion: "system", graphLabels: "documents" };

interface SettingsCtxValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reduceMotion: boolean;
}
const SettingsCtx = createContext<SettingsCtxValue>(null!);
export const useSettings = () => useContext(SettingsCtx);

function useSystemReducedMotion() {
  const [reduce, setReduce] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = () => setReduce(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => load("findwise.settings.v2", DEFAULT_SETTINGS));
  const system = useSystemReducedMotion();
  const reduceMotion = settings.motion === "reduce" || (settings.motion === "system" && system);

  useEffect(() => save("findwise.settings.v2", settings), [settings]);
  useEffect(() => {
    document.documentElement.dataset.motion = reduceMotion ? "reduce" : "full";
  }, [reduceMotion]);

  const update = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);
  const value = useMemo(() => ({ settings, update, reduceMotion }), [settings, update, reduceMotion]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

/* ---------- Backend health ---------- */

type HealthState = "checking" | "ok" | "down";
const HealthCtx = createContext<{ state: HealthState; check: () => void }>({ state: "checking", check: () => {} });
export const useHealth = () => useContext(HealthCtx);

function HealthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HealthState>("checking");
  const check = useCallback(() => {
    api
      .getHealth()
      .then((h) => setState(h.status === "ok" ? "ok" : "down"))
      .catch(() => setState("down"));
  }, []);
  useEffect(() => {
    check();
    const t = window.setInterval(check, 20_000);
    return () => window.clearInterval(t);
  }, [check]);
  return <HealthCtx.Provider value={{ state, check }}>{children}</HealthCtx.Provider>;
}

/* ---------- Account ---------- */

type AuthStatus = "loading" | "signed-in" | "signed-out" | "offline";

interface AuthCtxValue {
  user: User | null;
  status: AuthStatus;
  signup: (name: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  rename: (name: string) => Promise<void>;
  retry: () => void;
  expire: () => void;
}
const AuthCtx = createContext<AuthCtxValue>(null!);
export const useAuth = () => useContext(AuthCtx);

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const retry = useCallback(() => {
    setStatus("loading");
    api
      .getMe()
      .then((u) => {
        setUser(u);
        setStatus("signed-in");
      })
      .catch((e) => {
        setUser(null);
        setStatus(e instanceof ApiError && e.status === 401 ? "signed-out" : "offline");
      });
  }, []);
  useEffect(retry, [retry]);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const u = await api.signup(name, email, password);
    setUser(u);
    setStatus("signed-in");
  }, []);
  const login = useCallback(async (email: string, password: string) => {
    const u = await api.login(email, password);
    setUser(u);
    setStatus("signed-in");
  }, []);
  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setStatus("signed-out");
    }
  }, []);
  const rename = useCallback(async (name: string) => setUser(await api.updateMe(name)), []);
  const expire = useCallback(() => {
    setUser(null);
    setStatus("signed-out");
  }, []);

  const value = useMemo(
    () => ({ user, status, signup, login, logout, rename, retry, expire }),
    [user, status, signup, login, logout, rename, retry, expire],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

/* ---------- Library (stored on the server, per account) ---------- */

export interface UploadJob {
  id: string;
  name: string;
  state: "uploading" | "done" | "error";
  error?: string;
  docId?: string;
}

interface LibraryCtxValue {
  docs: Doc[]; // everything in the account, newest first
  uploads: Doc[]; // the person's own files (not samples)
  loading: boolean;
  jobs: UploadJob[];
  upload: (files: FileList | File[]) => Promise<void>;
  remove: (id: string) => Promise<void>;
  getDoc: (id: string) => Doc | undefined;
  reload: () => void;
}
const LibraryCtx = createContext<LibraryCtxValue>(null!);
export const useLibrary = () => useContext(LibraryCtx);

function LibraryProvider({ children }: { children: ReactNode }) {
  const { user, expire } = useAuth();
  const toast = useToast();
  const [uploads, setUploads] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(false);
  const [jobs, setJobs] = useState<UploadJob[]>([]);

  const handle = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof ApiError && err.status === 401) {
        expire();
        toast("Your session ended. Sign in again to continue.", "error");
        return err.message;
      }
      const message = err instanceof ApiError ? err.message : fallback;
      toast(message, "error");
      return message;
    },
    [expire, toast],
  );

  const reload = useCallback(() => {
    if (!user) return;
    setLoading(true);
    api
      .listDocuments()
      .then(setUploads)
      .catch((e) => handle(e, "Couldn't load your library."))
      .finally(() => setLoading(false));
  }, [user, handle]);

  useEffect(() => {
    setUploads([]);
    setJobs([]);
    if (user) reload();
  }, [user, reload]);

  const docs = useMemo(() => [...uploads].sort((a, b) => b.addedAt.localeCompare(a.addedAt)), [uploads]);

  const upload = useCallback(
    async (files: FileList | File[]) => {
      for (const file of Array.from(files)) {
        const jobId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const problem = validatePdfSafe(file);
        if (problem) {
          setJobs((j) => [{ id: jobId, name: file.name, state: "error" as const, error: problem }, ...j].slice(0, 6));
          toast(problem, "error");
          continue;
        }
        setJobs((j) => [{ id: jobId, name: file.name, state: "uploading" as const }, ...j].slice(0, 6));
        try {
          const doc = await api.uploadDocument(file);
          setUploads((u) => [doc, ...u]);
          setJobs((j) => j.map((x) => (x.id === jobId ? { ...x, state: "done", docId: doc.id } : x)));
          toast(doc.wordCount === 0 ? `Added ${doc.filename}. No text was found; it may be a scanned image.` : `Added ${doc.filename}.`);
        } catch (err) {
          const message = handle(err, "The upload didn't finish. Try again.");
          setJobs((j) => j.map((x) => (x.id === jobId ? { ...x, state: "error", error: message } : x)));
        }
      }
    },
    [toast, handle],
  );

  const remove = useCallback(
    async (id: string) => {
      await api.deleteDocument(id).catch((e) => {
        handle(e, "Couldn't remove that document.");
        throw e;
      });
      setUploads((u) => u.filter((d) => d.id !== id));
    },
    [handle],
  );

  const getDoc = useCallback((id: string) => docs.find((d) => d.id === id), [docs]);

  const own = useMemo(() => docs.filter((d) => !d.sample), [docs]);
  const value = useMemo(
    () => ({ docs, uploads: own, loading, jobs, upload, remove, getDoc, reload }),
    [docs, own, loading, jobs, upload, remove, getDoc, reload],
  );
  return <LibraryCtx.Provider value={value}>{children}</LibraryCtx.Provider>;
}

const validatePdfSafe = api.validatePdf;

/* ---------- Recent searches ---------- */

export function useRecentSearches() {
  const { user } = useAuth();
  const key = `findwise.recent.${user?.id ?? "anon"}`;
  const [recent, setRecent] = useState<string[]>(() => loadArray<string>(key));
  useEffect(() => setRecent(loadArray<string>(key)), [key]);
  const add = useCallback(
    (q: string) => {
      const v = q.trim();
      if (!v) return;
      setRecent((r) => {
        const next = [v, ...r.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 6);
        save(key, next);
        return next;
      });
    },
    [key],
  );
  const clear = useCallback(() => {
    save(key, []);
    setRecent([]);
  }, [key]);
  return { recent, add, clear };
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <SettingsProvider>
        <HealthProvider>
          <AuthProvider>
            <LibraryProvider>{children}</LibraryProvider>
          </AuthProvider>
        </HealthProvider>
      </SettingsProvider>
    </ToastProvider>
  );
}

/* ---------- Server capabilities ---------- */

export function useCapabilities() {
  const [caps, setCaps] = useState<api.Capabilities | null>(null);
  useEffect(() => {
    api.getCapabilities().then(setCaps).catch(() => setCaps(null));
  }, []);
  return caps;
}
