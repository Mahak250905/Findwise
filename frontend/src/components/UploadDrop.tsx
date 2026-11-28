import { useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import { useLibrary } from "../lib/store";

/** A drop tray for PDFs. Clicking or pressing Enter opens the file picker. */
export default function UploadDrop({ compact = false }: { compact?: boolean }) {
  const { upload, jobs } = useLibrary();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const busy = jobs.some((j) => j.state === "uploading");

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
  };

  return (
    <div className={`tray ${compact ? "tray-compact" : ""}`}>
      <div
        className={`tray-slot ${over ? "tray-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <div className="tray-sheets" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="tray-copy">
          <p className="tray-title">{over ? "Let go to add it" : "Drop PDFs here"}</p>
          <p className="soft tray-sub">Up to 10 MB each. Findwise reads the text so you can search it.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => input.current?.click()} disabled={busy}>
          <Icon name="upload" size={16} />
          {busy ? "Reading…" : "Choose files"}
        </button>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) void upload(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {jobs.length > 0 && (
        <ul role="list" className="jobs" aria-live="polite">
          {jobs.slice(0, compact ? 2 : 4).map((j) => (
            <li key={j.id} className={`job job-${j.state}`}>
              <span className="job-mark" aria-hidden="true" />
              <span className="job-name">{j.name}</span>
              <span className="job-state">
                {j.state === "uploading" && "Reading text…"}
                {j.state === "done" && j.docId && <Link to={`/app/library/${j.docId}`}>Open</Link>}
                {j.state === "error" && j.error}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
