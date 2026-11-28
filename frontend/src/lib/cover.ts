// Generative covers: every document gets its own illustrated cover, drawn from
// the Findwise palette. The same document always gets the same cover.
// Output is a plain SVG string, so it can be used as an <img> or a 3D texture.

export interface CoverScheme {
  bg: string;
  a: string;
  b: string;
  c: string;
  ink: string; // text colour that reads on bg
  dark: boolean;
}

export const SCHEMES: CoverScheme[] = [
  { bg: "#F9DBBD", a: "#DA627D", b: "#450920", c: "#FFF9F3", ink: "#450920", dark: false },
  { bg: "#E9E1F8", a: "#A53860", b: "#FFA5AB", c: "#FFF9F3", ink: "#450920", dark: false },
  { bg: "#DCE8D5", a: "#450920", b: "#F9DBBD", c: "#DA627D", ink: "#450920", dark: false },
  { bg: "#450920", a: "#FFA5AB", b: "#F9DBBD", c: "#DA627D", ink: "#FFF9F3", dark: true },
  { bg: "#FFA5AB", a: "#450920", b: "#F9DBBD", c: "#FFF9F3", ink: "#450920", dark: false },
  { bg: "#FFF3E8", a: "#DA627D", b: "#A9C29C", c: "#C9B8EE", ink: "#450920", dark: false },
  { bg: "#A53860", a: "#F9DBBD", b: "#FFA5AB", c: "#450920", ink: "#FFF9F3", dark: true },
  { bg: "#C9B8EE", a: "#450920", b: "#FFF9F3", c: "#DA627D", ink: "#450920", dark: false },
];

export const RATIOS = [1.25, 1.4, 1.15, 1.5, 1.3] as const; // height / width

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CoverSpec {
  seed: number;
  scheme: CoverScheme;
  ratio: number;
  kind: number;
}

export function coverSpec(key: string): CoverSpec {
  const seed = hashString(key);
  return {
    seed,
    scheme: SCHEMES[seed % SCHEMES.length],
    ratio: RATIOS[(seed >>> 3) % RATIOS.length],
    kind: (seed >>> 7) % 7,
  };
}

const f = (n: number) => Math.round(n * 10) / 10;

/** Smooth closed blob through points around a centre. */
function blob(cx: number, cy: number, r: number, R: () => number, points = 7): string {
  const pts = Array.from({ length: points }, (_, i) => {
    const ang = (i / points) * Math.PI * 2;
    const rr = r * (0.78 + R() * 0.4);
    return [cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr];
  });
  let d = "";
  for (let i = 0; i < points; i++) {
    const p0 = pts[(i - 1 + points) % points];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % points];
    const p3 = pts[(i + 2) % points];
    if (i === 0) d += `M${f(p1[0])},${f(p1[1])}`;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + "Z";
}

function art(spec: CoverSpec, W: number, H: number): string {
  const { scheme: s, seed } = spec;
  const R = rng(seed);
  const out: string[] = [];

  switch (spec.kind) {
    case 0: {
      // Arch window with a low sun and horizon bands
      const aw = W * 0.62;
      const ax = (W - aw) / 2;
      const top = H * 0.16;
      const bottom = H * 0.86;
      out.push(`<path d="M${f(ax)},${f(bottom)}V${f(top + aw / 2)}A${f(aw / 2)},${f(aw / 2)} 0 0 1 ${f(ax + aw)},${f(top + aw / 2)}V${f(bottom)}Z" fill="${s.c}"/>`);
      out.push(`<clipPath id="ar${seed}"><path d="M${f(ax)},${f(bottom)}V${f(top + aw / 2)}A${f(aw / 2)},${f(aw / 2)} 0 0 1 ${f(ax + aw)},${f(top + aw / 2)}V${f(bottom)}Z"/></clipPath>`);
      out.push(`<g clip-path="url(#ar${seed})">`);
      out.push(`<circle cx="${f(W / 2 + (R() - 0.5) * aw * 0.3)}" cy="${f(H * 0.52)}" r="${f(aw * 0.26)}" fill="${s.a}"/>`);
      for (let i = 0; i < 4; i++) {
        const y = H * (0.6 + i * 0.07);
        out.push(`<path d="M0,${f(y)} Q${f(W * 0.3)},${f(y - 18 + R() * 20)} ${f(W * 0.55)},${f(y)} T${W},${f(y - 6)} V${H} H0Z" fill="${i % 2 ? s.b : s.bg}" opacity="${i % 2 ? 0.9 : 0.75}"/>`);
      }
      out.push(`</g>`);
      out.push(`<path d="M${f(ax)},${f(bottom)}V${f(top + aw / 2)}A${f(aw / 2)},${f(aw / 2)} 0 0 1 ${f(ax + aw)},${f(top + aw / 2)}V${f(bottom)}" fill="none" stroke="${s.b}" stroke-width="2"/>`);
      break;
    }
    case 1: {
      // Big sun and layered rolling hills
      out.push(`<circle cx="${f(W * (0.3 + R() * 0.4))}" cy="${f(H * 0.34)}" r="${f(W * 0.24)}" fill="${s.a}"/>`);
      const layers = [s.c, s.b, s.a, s.b];
      layers.forEach((col, i) => {
        const y = H * (0.5 + i * 0.12);
        const k = 30 + R() * 40;
        out.push(`<path d="M0,${f(y)} C${f(W * 0.25)},${f(y - k)} ${f(W * 0.5)},${f(y + k * 0.6)} ${f(W * 0.75)},${f(y - k * 0.3)} S${W},${f(y - k * 0.5)} ${W},${f(y)} V${H} H0Z" fill="${col}" opacity="${0.55 + i * 0.15}"/>`);
      });
      break;
    }
    case 2: {
      // A fan of stacked sheets, one with a highlighted line
      const n = 4;
      for (let i = 0; i < n; i++) {
        const w = W * 0.5;
        const h = w * 1.3;
        const cx = W / 2 + (i - n / 2 + 0.5) * W * 0.06;
        const cy = H * 0.52 + (i % 2) * 8;
        const rot = (i - (n - 1) / 2) * 9 + (R() - 0.5) * 4;
        const fill = i === n - 1 ? s.c : [s.a, s.b, s.c][i % 3];
        out.push(`<g transform="rotate(${f(rot)} ${f(cx)} ${f(cy)})"><rect x="${f(cx - w / 2)}" y="${f(cy - h / 2)}" width="${f(w)}" height="${f(h)}" rx="3" fill="${fill}" stroke="${s.ink}" stroke-opacity=".18"/>`);
        if (i === n - 1) {
          for (let l = 0; l < 7; l++) {
            const lw = l === 6 ? w * 0.35 : w * (0.6 + R() * 0.15);
            out.push(`<rect x="${f(cx - w / 2 + 16)}" y="${f(cy - h / 2 + 28 + l * 16)}" width="${f(lw)}" height="4" rx="2" fill="${l === 2 ? s.a : s.ink}" opacity="${l === 2 ? 0.9 : 0.22}"/>`);
          }
          out.push(`<rect x="${f(cx - w / 2 + 16)}" y="${f(cy - h / 2 + 14)}" width="${f(w * 0.4)}" height="6" rx="3" fill="${s.ink}" opacity=".55"/>`);
        }
        out.push(`</g>`);
      }
      break;
    }
    case 3: {
      // Botanical: a curved stem with paired leaves
      const x0 = W * (0.4 + R() * 0.2);
      out.push(`<circle cx="${f(W * 0.7)}" cy="${f(H * 0.26)}" r="${f(W * 0.2)}" fill="${s.b}" opacity=".85"/>`);
      out.push(`<path d="M0,${f(H * 0.9)} Q${f(W * 0.5)},${f(H * 0.8)} ${W},${f(H * 0.9)} V${H} H0Z" fill="${s.c}" opacity=".7"/>`);
      const stem = `M${f(x0)},${f(H * 0.92)} C${f(x0 - 30)},${f(H * 0.65)} ${f(x0 + 40)},${f(H * 0.4)} ${f(x0 - 10)},${f(H * 0.14)}`;
      out.push(`<path d="${stem}" fill="none" stroke="${s.a}" stroke-width="4" stroke-linecap="round"/>`);
      for (let i = 0; i < 6; i++) {
        const t = 0.2 + i * 0.12;
        const y = H * (0.9 - t * 0.78);
        const x = x0 + Math.sin(t * 5) * 18;
        const side = i % 2 ? 1 : -1;
        const len = W * (0.3 - i * 0.022);
        const ang = side * (35 + R() * 15);
        out.push(`<ellipse cx="${f(x + side * len * 0.5)}" cy="${f(y)}" rx="${f(len * 0.55)}" ry="${f(len * 0.2)}" transform="rotate(${f(-ang)} ${f(x)} ${f(y)})" fill="${i % 3 === 0 ? s.c : s.a}" opacity="${i % 3 === 0 ? 1 : 0.9}"/>`);
      }
      break;
    }
    case 4: {
      // Bauhaus grid of quarter circles
      const cols = 3;
      const size = W / cols;
      const rows = Math.ceil(H / size);
      const cols4 = [s.a, s.b, s.c, s.bg];
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const x = c * size;
          const y = r * size;
          const col = cols4[Math.floor(R() * 4)];
          const corner = Math.floor(R() * 4);
          const cx = x + (corner % 2) * size;
          const cy = y + Math.floor(corner / 2) * size;
          out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(size)}" height="${f(size)}" fill="${cols4[(Math.floor(R() * 3) + 1) % 4]}" opacity=".35"/>`);
          out.push(`<clipPath id="q${seed}-${r}-${c}"><rect x="${f(x)}" y="${f(y)}" width="${f(size)}" height="${f(size)}"/></clipPath>`);
          out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(size)}" fill="${col}" clip-path="url(#q${seed}-${r}-${c})"/>`);
        }
      break;
    }
    case 5: {
      // Flowing wave bands
      const bands = 6;
      for (let i = 0; i < bands; i++) {
        const y = H * (0.18 + i * 0.13);
        const amp = 14 + R() * 18;
        const col = [s.a, s.c, s.b][i % 3];
        out.push(`<path d="M0,${f(y)} C${f(W * 0.3)},${f(y - amp)} ${f(W * 0.6)},${f(y + amp)} ${W},${f(y - amp * 0.4)} V${f(y + H * 0.09)} C${f(W * 0.6)},${f(y + H * 0.09 + amp)} ${f(W * 0.3)},${f(y + H * 0.09 - amp)} 0,${f(y + H * 0.09)}Z" fill="${col}" opacity="${0.75 + (i % 2) * 0.2}"/>`);
      }
      break;
    }
    default: {
      // Pebbles: soft organic shapes resting together
      const shapes = [
        [0.35, 0.38, 0.26, s.a],
        [0.7, 0.55, 0.2, s.b],
        [0.4, 0.72, 0.18, s.c],
        [0.78, 0.22, 0.12, s.c],
      ] as const;
      for (const [x, y, r, col] of shapes) out.push(`<path d="${blob(W * x, H * y, W * r, R)}" fill="${col}"/>`);
      out.push(`<circle cx="${f(W * 0.22)}" cy="${f(H * 0.82)}" r="6" fill="${s.ink}" opacity=".5"/>`);
      out.push(`<circle cx="${f(W * 0.62)}" cy="${f(H * 0.3)}" r="4" fill="${s.ink}" opacity=".5"/>`);
    }
  }
  return out.join("");
}

const cache = new Map<string, string>();

/** The cover as an SVG string. `key` should be stable for a document (its id). */
export function coverSvg(key: string, width = 300): string {
  const spec = coverSpec(key);
  const W = width;
  const H = Math.round(W * spec.ratio);
  const grain = `<filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ${spec.scheme.dark ? 1 : 0.27} 0 0 0 0 ${spec.scheme.dark ? 1 : 0.04} 0 0 0 0 ${spec.scheme.dark ? 1 : 0.13} 0 0 0 .09 0"/></filter>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${grain}</defs><rect width="${W}" height="${H}" fill="${spec.scheme.bg}"/>${art(spec, W, H)}<rect width="${W}" height="${H}" filter="url(#g)"/></svg>`;
}

export function coverUrl(key: string, width = 300): string {
  const id = `${key}:${width}`;
  let url = cache.get(id);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(coverSvg(key, width))}`;
    cache.set(id, url);
  }
  return url;
}
