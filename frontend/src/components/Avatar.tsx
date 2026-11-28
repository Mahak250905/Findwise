import { SCHEMES } from "../lib/cover";

export default function Avatar({ name, id, size = 34 }: { name: string; id: number; size?: number }) {
  const s = SCHEMES[(id * 3) % SCHEMES.length];
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span className="avatar" style={{ width: size, height: size, background: s.bg, color: s.ink, fontSize: size * 0.42 }} aria-hidden="true">
      {initials || "?"}
    </span>
  );
}
