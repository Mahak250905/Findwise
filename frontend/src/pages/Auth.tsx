import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import Wordmark from "../components/Wordmark";
import Cover from "../components/Cover";
import { useAuth, useHealth } from "../lib/store";
import { ApiError } from "../lib/api";

// Fixed cover keys so the collage is the same every visit.
const COLLAGE = ["atlas", "lease-2", "q3", "north", "handbook", "field-notes", "orchard", "ledger", "brief", "minutes", "garden", "tide"];

function Collage() {
  return (
    <div className="auth-art" aria-hidden="true">
      <div className="auth-wall">
        {[0, 1, 2].map((col) => (
          <div key={col} className={`auth-col auth-col-${col}`}>
            {[...COLLAGE.slice(col * 4, col * 4 + 4), ...COLLAGE.slice(col * 4, col * 4 + 4)].map((k, i) => (
              <Cover key={`${k}-${i}`} id={k} width={240} />
            ))}
          </div>
        ))}
      </div>
      <p className="auth-quote display">Every answer, with the page it came from.</p>
    </div>
  );
}

function useNext() {
  const [params] = useSearchParams();
  const next = params.get("next") ?? "/app";
  return next.startsWith("/app") ? next : "/app";
}

function OfflineNote() {
  const { state } = useHealth();
  if (state !== "down") return null;
  return (
    <p className="auth-offline" role="alert">
      The backend isn't reachable, so you can't sign in yet. Start it with <code>uvicorn backend.app.main:app --reload</code>.
    </p>
  );
}

export function Login() {
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const next = useNext();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    document.title = "Sign in · Findwise";
    return () => {
      document.title = "Findwise";
    };
  }, []);

  if (status === "signed-in") return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't sign in. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <Collage />
      <main className="auth-panel">
        <Wordmark />
        <div className="auth-form-wrap">
          <h1 className="auth-title">Welcome back</h1>
          <p className="soft">Sign in to open your library.</p>
          <OfflineNote />
          <form className="auth-form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="pw">
                <input
                  id="password"
                  className="input"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-pressed={show}>
                  {show ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-primary auth-submit" type="submit" disabled={busy || !email || !password}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="auth-switch">
            New to Findwise? <Link to={`/signup${next !== "/app" ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link>
          </p>
        </div>
        <Link to="/" className="auth-home soft">
          Back to the home page
        </Link>
      </main>
    </div>
  );
}

function strength(pw: string): { label: string; level: 0 | 1 | 2 | 3 } {
  if (pw.length === 0) return { label: "At least 8 characters", level: 0 };
  if (pw.length < 8) return { label: `${8 - pw.length} more ${8 - pw.length === 1 ? "character" : "characters"}`, level: 1 };
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 14 || (pw.length >= 10 && variety >= 3)) return { label: "Strong password", level: 3 };
  return { label: "Good. Longer is stronger.", level: 2 };
}

export function Signup() {
  const { signup, status } = useAuth();
  const navigate = useNavigate();
  const next = useNext();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const st = strength(password);

  useEffect(() => {
    document.title = "Create an account · Findwise";
    return () => {
      document.title = "Findwise";
    };
  }, []);

  if (status === "signed-in") return <Navigate to={next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError("Enter a valid email address.");
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    setBusy(true);
    try {
      await signup(name, email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't create your account. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth auth-signup">
      <Collage />
      <main className="auth-panel">
        <Wordmark />
        <div className="auth-form-wrap">
          <h1 className="auth-title">Start your library</h1>
          <p className="soft">Your documents stay private to your account.</p>
          <OfflineNote />
          <form className="auth-form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="pw">
                <input
                  id="password"
                  className="input"
                  type={show ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby="pw-hint"
                  required
                />
                <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-pressed={show}>
                  {show ? "Hide" : "Show"}
                </button>
              </div>
              <div className={`pw-meter pw-${st.level}`} aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <span id="pw-hint" className="field-hint">
                {st.label}
              </span>
            </div>
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-primary auth-submit" type="submit" disabled={busy || !name.trim() || !email || !password}>
              {busy ? "Creating your account…" : "Create account"}
            </button>
          </form>
          <p className="auth-switch">
            Already have an account? <Link to={`/login${next !== "/app" ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link>
          </p>
        </div>
        <Link to="/" className="auth-home soft">
          Back to the home page
        </Link>
      </main>
    </div>
  );
}
