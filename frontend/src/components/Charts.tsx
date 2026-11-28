/** Small, dependency-free SVG charts drawn from real library data. */

export function Sparkline({ values, tone = "#A53860", height = 36 }: { values: number[]; tone?: string; height?: number }) {
  const w = 120;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / Math.max(values.length - 1, 1)) * w, height - 3 - (v / max) * (height - 8)]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const id = `sp-${tone.replace("#", "")}`;
  return (
    <svg className="spark" viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={tone} stopOpacity=".28" />
          <stop offset="1" stopColor={tone} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${height} L0,${height}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={tone} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function AreaChart({ series, labels, height = 230, label }: { series: number[]; labels: string[]; height?: number; label: string }) {
  const w = 600;
  const pad = { l: 28, r: 8, t: 12, b: 24 };
  const max = Math.max(...series, 1);
  const step = Math.max(1, Math.ceil(max / 3));
  const ticks = [0, step, step * 2, step * 3].filter((t) => t <= Math.max(max, step * 3));
  const top = ticks[ticks.length - 1];
  const x = (i: number) => pad.l + (i / Math.max(series.length - 1, 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / top) * (height - pad.t - pad.b);
  const pts = series.map((v, i) => [x(i), y(v)] as const);
  // Smooth curve through the points (Catmull-Rom to Bézier).
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return (
    <svg className="area" viewBox={`0 0 ${w} ${height}`} role="img" aria-label={`${label}: ${series.map((v, i) => `${labels[i]} ${v}`).join(", ")}`}>
      <defs>
        <linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#DA627D" stopOpacity=".32" />
          <stop offset="1" stopColor="#E9E1F8" stopOpacity=".05" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="rgba(69,9,32,.08)" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#7A4A58">
            {t}
          </text>
        </g>
      ))}
      <path d={`${d} L${x(series.length - 1)},${y(0)} L${x(0)},${y(0)}Z`} fill="url(#area-fill)" />
      <path d={d} fill="none" stroke="#A53860" strokeWidth="2.2" strokeLinecap="round" />
      {pts.map(([px, py], i) => (
        <circle key={i} cx={px} cy={py} r={series[i] ? 3.5 : 0} fill="#fff" stroke="#A53860" strokeWidth="2">
          <title>{`${labels[i]}: ${series[i]}`}</title>
        </circle>
      ))}
      {labels.map((l, i) =>
        i % Math.ceil(labels.length / 6) === 0 || i === labels.length - 1 ? (
          <text key={i} x={x(i)} y={height - 6} textAnchor="middle" fontSize="11" fill="#7A4A58">
            {l}
          </text>
        ) : null,
      )}
    </svg>
  );
}

/** Counts per day for the last `days` days, oldest first. */
export function perDay(dates: string[], days: number): number[] {
  const out = Array.from({ length: days }, () => 0);
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  for (const d of dates) {
    const ago = Math.floor((today.getTime() - new Date(d).getTime()) / 86_400_000);
    if (ago >= 0 && ago < days) out[days - 1 - ago]++;
  }
  return out;
}

export function dayLabels(days: number): string[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1 - i));
    return d.toLocaleDateString("en", { day: "numeric", month: "short" });
  });
}
