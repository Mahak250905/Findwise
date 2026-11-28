import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import { useAuth, useCapabilities, useHealth, useLibrary, useSettings, useToast } from "../lib/store";
import * as api from "../lib/api";
import { ApiError } from "../lib/api";
import type { MotionPref } from "../lib/types";
import { fmt } from "../lib/format";

export default function Settings() {
  const { settings, update } = useSettings();
  const { uploads, docs, reload } = useLibrary();
  const caps = useCapabilities();
  const [busy, setBusy] = useState(false);
  const samples = async (action: "add" | "remove") => {
    setBusy(true);
    try {
      if (action === "add") {
        const { added } = await api.addSamples();
        toast(added ? `Added ${added} sample documents.` : "The samples are already in your library.");
      } else {
        const { removed } = await api.removeSamples();
        toast(`Removed ${removed} sample documents.`);
      }
      reload();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "That didn't work. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };
  const { state, check } = useHealth();
  const { user, rename, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);

  return (
    <div className="settings">
      <header className="page-head">
        <h1 className="page-title">Settings</h1>
      </header>

      {user && (
        <section className="set-group" aria-labelledby="s-you">
          <div className="set-intro">
            <h2 id="s-you" className="set-title">Account</h2>
            <p className="soft">Your library is private to this account.</p>
          </div>
          <div className="set-body">
            <div className="set-account">
              <Avatar name={user.name} id={user.id} size={52} />
              <div>
                <p className="set-account-name">{user.name}</p>
                <p className="field-hint">{user.email}</p>
              </div>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  await rename(name);
                  toast("Name saved.");
                } catch (err) {
                  toast(err instanceof ApiError ? err.message : "Couldn't save your name.", "error");
                } finally {
                  setSaving(false);
                }
              }}
            >
              <div className="field">
                <label htmlFor="name">Name</label>
                <div className="set-inline">
                  <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" />
                  <button className="btn btn-quiet" type="submit" disabled={saving || !name.trim() || name.trim() === user.name}>
                    {saving ? "Saving…" : "Save name"}
                  </button>
                </div>
              </div>
            </form>
            <div className="set-row">
              <div>
                <p>Sign out</p>
                <p className="field-hint">You'll need your email and password to come back.</p>
              </div>
              <button
                className="btn btn-quiet"
                onClick={async () => {
                  await logout();
                  toast("Signed out.");
                  navigate("/login");
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </section>
      )}

      <section className="set-group" aria-labelledby="s-motion">
        <div className="set-intro">
          <h2 id="s-motion" className="set-title">Motion</h2>
          <p className="soft">Controls the drifting paper on the home page and the settling of the connections map.</p>
        </div>
        <fieldset className="set-body set-radios">
          <legend className="sr-only">Motion</legend>
          {(
            [
              ["system", "Match my device", "Uses your operating system's reduced motion setting."],
              ["reduce", "Reduce motion", "Everything appears in place, without animation."],
              ["full", "Full motion", "Gentle movement throughout."],
            ] as [MotionPref, string, string][]
          ).map(([v, label, hint]) => (
            <label key={v} className="radio">
              <input type="radio" name="motion" value={v} checked={settings.motion === v} onChange={() => update({ motion: v })} />
              <span>
                {label}
                <span className="field-hint">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </section>

      <section className="set-group" aria-labelledby="s-lib">
        <div className="set-intro">
          <h2 id="s-lib" className="set-title">Library</h2>
          <p className="soft">Your documents are stored on the Findwise server under your account.</p>
        </div>
        <div className="set-body">
          <div className="set-row">
            <div>
              <p>Sample documents</p>
              <p className="field-hint">Four example documents to try search, answers and connections.</p>
            </div>
            <span className="set-inline">
              <button className="btn btn-quiet" disabled={busy} onClick={() => samples("add")}>
                Add samples
              </button>
              <button className="btn btn-quiet" disabled={busy || docs.every((d) => !d.sample)} onClick={() => samples("remove")}>
                Remove samples
              </button>
            </span>
          </div>
          <p className="field-hint">
            {uploads.length
              ? `${fmt(uploads.length)} ${uploads.length === 1 ? "document" : "documents"} in your account. Remove individual documents from the Library list view.`
              : "You haven't uploaded anything yet."}
          </p>
        </div>
      </section>

      <section className="set-group" aria-labelledby="s-api">
        <div className="set-intro">
          <h2 id="s-api" className="set-title">Backend</h2>
          <p className="soft">Findwise reads PDFs and stores your library through its API.</p>
        </div>
        <div className="set-body">
          <div className="set-row">
            <p className="set-status">
              <span className={`dot ${state === "ok" ? "dot-ok" : state === "down" ? "dot-bad" : "dot-wait"}`} />
              {state === "ok" ? "Connected and reading files." : state === "down" ? "Not reachable." : "Checking…"}
            </p>
            <button className="btn btn-quiet" onClick={check}>
              Check again
            </button>
          </div>
          {caps && (
            <ul role="list" className="set-caps">
              <li>
                <span className={`dot ${caps.semantic_search ? "dot-ok" : "dot-wait"}`} />
                <span>
                  <strong>Meaning-based search</strong> {caps.semantic_search ? "is on." : "is off."}
                  {!caps.semantic_search && (
                    <span className="field-hint">
                      {" "}
                      Run <code>pip install tokenizers</code> and <code>python -m backend.app.scripts.download_model</code>, then restart the backend.
                    </span>
                  )}
                </span>
              </li>
              <li>
                <span className={`dot ${caps.ai_answers ? "dot-ok" : "dot-wait"}`} />
                <span>
                  <strong>Written answers</strong> {caps.ai_answers ? "are on." : "are off."}
                  {!caps.ai_answers && (
                    <span className="field-hint">
                      {" "}
                      Set <code>ANTHROPIC_API_KEY</code> before starting the backend.
                    </span>
                  )}
                </span>
              </li>
            </ul>
          )}
          {state === "down" && (
            <p className="field-hint">
              Start it from the project folder with <code>uvicorn backend.app.main:app --reload</code>.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
