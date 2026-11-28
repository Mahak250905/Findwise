import { useEffect, useRef, useState } from "react";
import { useSettings } from "../lib/store";

/** Mounts the 3D paper scene, with a drawn fallback when WebGL isn't available. */
export default function PaperField({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ setReduceMotion: (r: boolean) => void; dispose: () => void } | null>(null);
  const { reduceMotion } = useSettings();
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Load three.js only when this component mounts, keeping it out of the app bundle.
    import("../three/PaperScene").then(({ PaperScene, webglAvailable }) => {
      if (cancelled || !ref.current) return;
      if (!webglAvailable()) {
        setFallback(true);
        return;
      }
      try {
        sceneRef.current = new PaperScene(ref.current, { reduceMotion });
      } catch {
        setFallback(true);
      }
    });
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setReduceMotion(reduceMotion);
  }, [reduceMotion]);

  return (
    <div ref={ref} className={`paper-field ${className}`} role="img" aria-label="Sheets of paper pinned to a wall, joined by thread">
      {fallback && <FallbackDrawing />}
    </div>
  );
}

function FallbackDrawing() {
  const sheets = [
    [40, 60, -7, "#FFFDF9"],
    [190, 20, 4, "#F9DBBD"],
    [330, 80, 8, "#E9E1F8"],
    [110, 230, 5, "#DCE8D5"],
    [270, 250, -6, "#FFFDF9"],
  ] as const;
  return (
    <svg viewBox="0 0 480 420" width="100%" height="100%">
      <g stroke="#DA627D" strokeWidth="1.2" fill="none" opacity="0.7">
        <path d="M95 70 Q160 90 245 30" />
        <path d="M245 30 Q310 80 385 90" />
        <path d="M95 70 Q120 170 165 240" />
        <path d="M165 240 Q240 280 325 260" />
        <path d="M385 90 Q370 190 325 260" />
      </g>
      {sheets.map(([x, y, r, fill], i) => (
        <g key={i} transform={`rotate(${r} ${x + 55} ${y + 70})`}>
          <rect x={x} y={y} width="110" height="140" rx="2" fill={fill} stroke="#EAD9CC" />
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <rect key={k} x={x + 14} y={y + 34 + k * 14} width={k === 5 ? 44 : 80} height="3" fill="#7A4A58" opacity="0.25" />
          ))}
          <rect x={x + 14} y={y + 16} width="56" height="5" fill="#450920" opacity="0.5" />
        </g>
      ))}
      {[
        [95, 70],
        [245, 30],
        [385, 90],
        [165, 240],
        [325, 260],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5" fill="#A53860" />
      ))}
    </svg>
  );
}
