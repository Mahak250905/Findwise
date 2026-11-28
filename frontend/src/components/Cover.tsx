import { coverSpec, coverUrl } from "../lib/cover";

/** The illustrated cover for a document. Decorative: the title is always shown next to it. */
export default function Cover({ id, width = 300, className = "", fixedRatio }: { id: string; width?: number; className?: string; fixedRatio?: number }) {
  const ratio = fixedRatio ?? coverSpec(id).ratio;
  return (
    <img
      className={`cover ${className}`}
      src={coverUrl(id, width)}
      alt=""
      width={width}
      height={Math.round(width * ratio)}
      style={{ aspectRatio: `1 / ${ratio}` }}
      draggable={false}
      decoding="async"
    />
  );
}

export function coverTone(id: string) {
  return coverSpec(id).scheme;
}
