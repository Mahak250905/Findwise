import { Link } from "react-router-dom";

/** Serif wordmark with a small folded-sheet glyph. */
export default function Wordmark({ to = "/", size = 26 }: { to?: string; size?: number }) {
  return (
    <Link to={to} className="wordmark" style={{ fontSize: size }} aria-label="Findwise home">
      <svg width={size * 0.72} height={size * 0.9} viewBox="0 0 20 25" aria-hidden="true">
        <path d="M1.5 1.5h12l5 5v17h-17z" fill="var(--paper)" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M13.5 1.5v5h5" fill="var(--peach)" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M5 12h8M5 15.5h6M5 19h8" stroke="var(--rose)" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      <span>Findwise</span>
    </Link>
  );
}
