import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/store";
import Wordmark from "./Wordmark";

/** Shows its children only to a signed-in person; everyone else goes to sign in. */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { status, retry } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div className="gate">
        <Wordmark />
        <p className="soft">Opening your library…</p>
      </div>
    );
  }
  if (status === "offline") {
    return (
      <div className="gate">
        <Wordmark />
        <h1 className="section-title">Findwise can't reach its backend</h1>
        <p className="soft gate-text">
          Start it from the project folder with <code>uvicorn backend.app.main:app --reload</code>, then try again.
          Check <a href="http://127.0.0.1:8000/health">127.0.0.1:8000/health</a> shows <code>"status":"ok"</code>.
        </p>
        <button className="btn btn-primary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  }
  if (status === "signed-out") {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <>{children}</>;
}
