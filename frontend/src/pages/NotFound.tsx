import { Link } from "react-router-dom";

export default function NotFound({ standalone = false }: { standalone?: boolean }) {
  return (
    <div className="empty" style={standalone ? { margin: "0 auto", padding: "15vh 16px" } : undefined}>
      <h2>This page isn't in the library</h2>
      <p className="soft">The link may be old, or the page was moved.</p>
      <Link className="btn btn-quiet" to={standalone ? "/" : "/app"}>
        {standalone ? "Go to the home page" : "Back to your desk"}
      </Link>
    </div>
  );
}
