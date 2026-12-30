// Small SVG building blocks for the Dress Up dolls and clothes. Strings only, no DOM code: the server loads this too.
// Everything is drawn on one 400 x 640 template doll; characters.ts then fits it to each character.
export const HEX = /^#[0-9a-f]{6}$/i;
/** Mix a color toward white (amt > 0) or black (amt < 0). */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
export const P = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const line = (d: string, stroke: string, w: number, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const C = (x: number, y: number, r: number, fill: string, extra = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
export const E = (x: number, y: number, rx: number, ry: number, fill: string, extra = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
export function star(x: number, y: number, s: number, fill: string, extra = "") {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 ? 0.45 : 1;
    return `${(x + Math.cos(a) * rad * s).toFixed(1)},${(y + Math.sin(a) * rad * s).toFixed(1)}`;
  }).join(" ");
  return `<polygon points="${pts}" fill="${fill}" ${extra}/>`;
}
export const heart = (x: number, y: number, s: number, fill: string) =>
  `<path transform="translate(${x},${y}) scale(${s})" d="M0,6 C-12,-4 -7,-14 0,-6 C7,-14 12,-4 0,6Z" fill="${fill}"/>`;
export const flower = (x: number, y: number, r: number, color: string) =>
  [0, 72, 144, 216, 288].map((a) => C(x + Math.cos((a * Math.PI) / 180) * r, y + Math.sin((a * Math.PI) / 180) * r, r * 0.9, color)).join("") + C(x, y, r * 0.7, "#ffd23f");
/** A wavy trim line from x1 to x2 at height y. */
export function wave(x1: number, x2: number, y: number, n: number, depth: number) {
  const w = (x2 - x1) / n;
  let d = `M${x1},${y}`;
  for (let i = 0; i < n; i++) d += ` q${w / 2},${depth} ${w},0`;
  return d;
}
// ---------- the doll: fashion-doll proportions ----------
export const GOLD = "#ffd23f";
export const mirror = (svg: string) => `<g transform="matrix(-1 0 0 1 400 0)">${svg}</g>`;
export const lg = (id: string, stops: [number, string, number?][], vertical = true) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</linearGradient>`;
/** Soft fabric shading, light at the top and deeper at the hem. */
export const fabric = (id: string, c: string) => lg(id, [[0, shade(c, 0.35)], [0.55, c], [1, shade(c, -0.22)]]);
/** A satin sheen: soft white bands across the fabric. */
export const satin = (id: string) => lg(id, [[0, "#fff", 0], [0.32, "#fff", 0.42], [0.45, "#fff", 0], [0.7, "#fff", 0.22], [1, "#fff", 0]], false);
export const goldGrad = lg("gg", [[0, "#fff3b0"], [0.5, GOLD], [1, "#d49a00"]]);
export const sparkle = (x: number, y: number, s: number, fill = "#fff") =>
  P(`M${x},${y - s} Q${x + s * 0.18},${y - s * 0.18} ${x + s},${y} Q${x + s * 0.18},${y + s * 0.18} ${x},${y + s} Q${x - s * 0.18},${y + s * 0.18} ${x - s},${y} Q${x - s * 0.18},${y - s * 0.18} ${x},${y - s}Z`, fill);
export const sparkles = (pts: number[][], s = 5, fill = "#fff") => pts.map(([x, y], i) => sparkle(x, y, i % 3 ? s * 0.65 : s, fill)).join("");
export const gem = (x: number, y: number, r: number, c: string) => C(x, y, r, c, `stroke="${GOLD}" stroke-width="1.2"`) + C(x - r * 0.35, y - r * 0.35, r * 0.35, "#fff", 'opacity=".85"');
export const bow = (x: number, y: number, s: number, c: string) => {
  const half = P(`M${x},${y} Q${x - 10 * s},${y - 13 * s} ${x - 16 * s},${y - 6 * s} Q${x - 18 * s},${y + 4 * s} ${x - 12 * s},${y + 8 * s} Q${x - 6 * s},${y + 6 * s} ${x},${y}Z`, c) +
    line(`M${x - 2 * s},${y + 2 * s} Q${x - 6 * s},${y + 10 * s} ${x - 9 * s},${y + 18 * s}`, c, 3 * s);
  return half + `<g transform="matrix(-1 0 0 1 ${2 * x} 0)">${half}</g>` + C(x, y, 3.2 * s, shade(c, -0.2));
};
/** A soft tulle layer from the waist down to y. */
export function tutu(top: number, topHalf: number, y: number, half: number, n: number) {
  const x1 = 200 - half;
  const w = (half * 2) / n;
  let d = `M${200 - topHalf},${top} L${200 + topHalf},${top} L${200 + half},${y}`;
  for (let i = n - 1; i >= 0; i--) d += ` Q${x1 + w * i + w / 2},${y + 16} ${x1 + w * i},${y}`;
  return d + "Z";
}

export const FACE = "M161,100 Q161,58 200,58 Q239,58 239,100 Q239,135 214,148 Q200,155 186,148 Q161,135 161,100Z";
export const TORSO = "M158,188 Q160,178 178,176 L222,176 Q240,178 242,188 L236,214 Q226,240 220,266 Q232,288 230,306 L170,306 Q168,288 180,266 Q174,240 164,214Z";
export const BODICE = "M164,206 Q182,194 200,205 Q218,194 236,206 L234,214 Q226,240 220,268 L180,268 Q174,240 166,214Z";
export const LEG = "M171,300 L200,300 L198,336 Q195,420 193,452 Q191,520 190,590 L180,590 Q177,520 176,452 Q168,380 171,300Z";
export const FOOT = "M179,588 L191,588 Q193,602 188,614 L182,614 Q177,602 179,588Z";
/** Half-width of the big ball-gown skirt and the A-line skirt at height y (for placing trims). */
export const hwBall = (y: number) => 20 + 122 * Math.pow(Math.max(0, y - 262) / 342, 0.8);
export const hwA = (y: number) => 20 + 92 * Math.pow(Math.max(0, y - 262) / 344, 0.85);
export const SK_BALL = "M180,262 L220,262 Q300,330 342,604 Q200,634 58,604 Q100,330 180,262Z";
export const SK_A = "M180,262 L220,262 Q284,380 312,606 Q200,628 88,606 Q116,380 180,262Z";


export const hairCap = (c: string) => E(200, 94, 44, 50, c);
export const ruffle = (hw: (y: number) => number, y: number, c: string, n = 10) => line(wave(200 - hw(y), 200 + hw(y), y, n, 12), shade(c, 0.5), 6) + line(wave(200 - hw(y), 200 + hw(y), y + 5, n, 12), shade(c, -0.15), 1.5);
export const bodice = (c: string, fill = "url(#dg)") => P(BODICE, fill) + P(BODICE, "url(#ds)") + line("M200,212 L200,264", shade(c, -0.2), 1, 'opacity=".5"');
export const SHOE = "M178,590 Q185,583 192,590 L190,610 Q185,618 180,610Z";
export const pair = (one: string) => one + mirror(one);
