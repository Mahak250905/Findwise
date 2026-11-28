import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import Icon from "./Icon";
import Wordmark from "./Wordmark";
import Avatar from "./Avatar";
import CommandPalette, { UPLOAD_EVENT, openPalette } from "./CommandPalette";
import { useAuth, useHealth, useLibrary, useToast } from "../lib/store";
import { fmt } from "../lib/format";

const NAV = [
  { to: "/app", label: "Desk", icon: "desk", end: true, tone: "peach" },
  { to: "/app/library", label: "Library", icon: "library", tone: "lavender" },
  { to: "/app/search", label: "Search & Ask", icon: "sparkle", tone: "blush" },
  { to: "/app/graph", label: "Connections", icon: "graph", tone: "sage" },
  { to: "/app/analytics", label: "Insights", icon: "chart", tone: "peach" },
];

const TITLES: [RegExp, string][] = [
  [/^\/app\/?$/, "Desk"],
  [/^\/app\/library\/.+/, "Document"],
  [/^\/app\/library/, "Library"],
  [/^\/app\/search/, "Search & Ask"],
  [/^\/app\/graph/, "Connections"],
  [/^\/app\/analytics/, "Insights"],
  [/^\/app\/settings/, "Settings"],
];

export default function AppShell() {
  const { docs, upload } = useLibrary();
  const { state, check } = useHealth();
  const { user, logout } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const isMac = typeof navigator !== "undefined" && navigator.platform.includes("Mac");

  useEffect(() => setOpen(false), [location.pathname]);

  // One upload entry point for the top bar and the command palette.
  useEffect(() => {
    const onUpload = () => fileInput.current?.click();
    window.addEventListener(UPLOAD_EVENT, onUpload);
    return () => window.removeEventListener(UPLOAD_EVENT, onUpload);
  }, []);

  // "/" jumps to search, like most reading tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || t.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      if (location.pathname === "/app/search") document.getElementById("search-input")?.focus();
      else navigate("/app/search");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [location.pathname, navigate]);

  const isGraph = location.pathname.startsWith("/app/graph");
  const pageTitle = TITLES.find(([re]) => re.test(location.pathname))?.[1] ?? "Findwise";

  const signOut = async () => {
    await logout();
    toast("Signed out.");
    navigate("/login");
  };

  return (
    <div className={`shell ${isGraph ? "shell-bleed" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <CommandPalette />
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) {
            void upload(e.target.files);
            if (!location.pathname.startsWith("/app/library") && location.pathname !== "/app") navigate("/app/library");
          }
          e.target.value = "";
        }}
      />

      <header className="topbar">
        <Wordmark to="/app" size={22} />
        <span className="topbar-actions">
          <button className="btn btn-quiet topbar-icon" onClick={openPalette} aria-label="Search and commands">
            <Icon name="search" />
          </button>
          <button className="btn btn-quiet topbar-icon" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="rail" aria-label={open ? "Close menu" : "Open menu"}>
            <Icon name={open ? "close" : "menu"} />
          </button>
        </span>
      </header>

      <aside id="rail" className={`rail ${open ? "rail-open" : ""}`}>
        <div className="rail-brand">
          <Wordmark to="/app" />
        </div>

        <button type="button" className="rail-search" onClick={openPalette}>
          <Icon name="search" size={16} />
          <span>Search or ask…</span>
          <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
        </button>

        <nav aria-label="Main">
          <p className="rail-section">Workspace</p>
          <ul role="list" className="rail-nav">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className="rail-link">
                  <span className={`rail-chip chip-${n.tone}`} aria-hidden="true">
                    <Icon name={n.icon} size={15} />
                  </span>
                  <span>{n.label}</span>
                  {n.to === "/app/library" && <span className="rail-count num">{fmt(docs.length)}</span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="rail-foot">
          <NavLink to="/app/settings" className="rail-link">
            <span className="rail-chip chip-ink" aria-hidden="true">
              <Icon name="settings" size={15} />
            </span>
            <span>Settings</span>
          </NavLink>
          {state === "down" && (
            <button type="button" className="rail-status" onClick={check} title="Check the connection again">
              <span className="dot dot-bad" />
              <span>Backend offline. Retry</span>
            </button>
          )}
          {user && (
            <div className="rail-user">
              <Avatar name={user.name} id={user.id} />
              <span className="rail-user-text">
                <span className="rail-user-name">{user.name}</span>
                <span className="rail-user-mail">{user.email}</span>
              </span>
              <button type="button" className="btn btn-text rail-signout" onClick={signOut}>
                Sign out
              </button>
            </div>
          )}
        </div>
      </aside>
      {open && <div className="rail-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <div className="workspace">
        {!isGraph && (
          <header className="appbar">
            <p className="appbar-title">{pageTitle}</p>
            <button type="button" className="appbar-search" onClick={openPalette}>
              <Icon name="search" size={16} />
              <span>Search documents or ask a question</span>
              <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => fileInput.current?.click()}>
              <Icon name="upload" size={16} /> Upload
            </button>
            {user && (
              <Link to="/app/settings" className="appbar-avatar" aria-label="Account settings">
                <Avatar name={user.name} id={user.id} size={34} />
              </Link>
            )}
          </header>
        )}
        <main id="main" className="main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
