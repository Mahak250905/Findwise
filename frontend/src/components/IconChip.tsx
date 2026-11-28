import Icon from "./Icon";

export type ChipTone = "peach" | "lavender" | "sage" | "blush" | "berry" | "ink";

/** A small coloured tile holding an icon; colour encodes the kind of thing. */
export default function IconChip({ icon, tone = "lavender", size = 34 }: { icon: string; tone?: ChipTone; size?: number }) {
  return (
    <span className={`chip chip-${tone}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon name={icon} size={Math.round(size * 0.52)} />
    </span>
  );
}
