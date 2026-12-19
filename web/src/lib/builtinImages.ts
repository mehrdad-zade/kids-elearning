// Procedurally drawn puzzle pictures (800x600), so the app works with no uploads.
import { seededRng, type Rng } from "./mathGen";

export interface BuiltinImage {
  id: string;
  name: string;
  svg: (rng: Rng) => string;
}

const r = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo);
const pick = <T,>(rng: Rng, arr: T[]) => arr[Math.floor(rng() * arr.length)];
const wrap = (body: string, defs = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><defs>${defs}</defs>${body}</svg>`;
const grad = (id: string, a: string, b: string, vertical = true) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

function cloud(x: number, y: number, s: number, fill = "#fff") {
  return `<g fill="${fill}" transform="translate(${x},${y}) scale(${s})"><ellipse cx="0" cy="0" rx="60" ry="32"/><ellipse cx="45" cy="-18" rx="42" ry="34"/><ellipse cx="-40" cy="-10" rx="36" ry="26"/><ellipse cx="80" cy="4" rx="40" ry="26"/></g>`;
}
function flower(x: number, y: number, color: string, s = 1) {
  const petals = Array.from({ length: 6 }, (_, i) => `<ellipse cx="0" cy="-14" rx="8" ry="14" transform="rotate(${i * 60})" fill="${color}"/>`).join("");
  return `<g transform="translate(${x},${y}) scale(${s})"><path d="M0,0 Q4,40 0,70" stroke="#3a9d3a" stroke-width="5" fill="none"/>${petals}<circle r="8" fill="#ffd23f"/></g>`;
}
function fish(x: number, y: number, color: string, s: number, flip: boolean) {
  return `<g transform="translate(${x},${y}) scale(${flip ? -s : s},${s})"><path d="M-50,0 Q0,-40 40,0 Q0,40 -50,0Z" fill="${color}"/><path d="M-45,0 L-80,-25 L-75,0 L-80,25Z" fill="${color}" opacity=".85"/><circle cx="20" cy="-6" r="6" fill="#fff"/><circle cx="22" cy="-6" r="3" fill="#222"/><path d="M-10,-20 Q-5,0 -10,20" stroke="#fff" stroke-width="3" fill="none" opacity=".5"/></g>`;
}
function star(x: number, y: number, s: number, fill: string) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 ? 0.45 : 1;
    return `${(Math.cos(a) * rad * s).toFixed(1)},${(Math.sin(a) * rad * s).toFixed(1)}`;
  }).join(" ");
  return `<polygon transform="translate(${x},${y})" points="${pts}" fill="${fill}"/>`;
}

export const BUILTIN_IMAGES: BuiltinImage[] = [
  {
    id: "meadow",
    name: "Sunny meadow",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#sky)"/>
        <circle cx="660" cy="110" r="70" fill="#ffd93b"/>${Array.from({ length: 12 }, (_, i) => `<rect x="650" y="0" width="20" height="40" rx="10" fill="#ffd93b" transform="rotate(${i * 30} 660 110) translate(0 -10)"/>`).join("")}
        ${cloud(150, 110, 1)}${cloud(420, 70, 0.7)}
        <path d="M0,380 Q200,300 400,370 T800,350 V600 H0Z" fill="#7ccf5a"/>
        <path d="M0,450 Q250,390 500,450 T800,440 V600 H0Z" fill="#5db845"/>
        ${Array.from({ length: 14 }, () => flower(r(rng, 30, 770), r(rng, 440, 540), pick(rng, ["#ff5d8f", "#ff9f1c", "#b56cff", "#ff4d4d", "#4dabff"]), r(rng, 0.8, 1.3))).join("")}
        <g transform="translate(${r(rng, 200, 500)},250)"><ellipse rx="26" ry="16" fill="#ffcc00"/><path d="M-12,-14 v28 M0,-16 v32 M12,-14 v28" stroke="#222" stroke-width="5"/><ellipse cx="-6" cy="-20" rx="14" ry="10" fill="#e6f7ff" opacity=".9"/><ellipse cx="10" cy="-22" rx="14" ry="10" fill="#e6f7ff" opacity=".9"/><circle cx="24" cy="-2" r="3" fill="#222"/></g>`,
        grad("sky", "#6ec6ff", "#d4f1ff"),
      ),
  },
  {
    id: "ocean",
    name: "Under the sea",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#sea)"/>
        ${Array.from({ length: 6 }, (_, i) => `<path d="M${i * 140 - 40},0 L${i * 140 + 40},0 L${i * 140 + 120},600 L${i * 140 + 40},600Z" fill="#fff" opacity=".05"/>`).join("")}
        <path d="M0,520 Q200,480 400,520 T800,510 V600 H0Z" fill="#f2d49b"/>
        ${Array.from({ length: 5 }, () => { const x = r(rng, 40, 760); return `<path d="M${x},530 q-20,-60 0,-120 q20,-60 0,-120" stroke="#2fbf71" stroke-width="12" fill="none" stroke-linecap="round"/>`; }).join("")}
        ${Array.from({ length: 6 }, () => fish(r(rng, 100, 700), r(rng, 80, 440), pick(rng, ["#ff7b00", "#ffd000", "#ff4f81", "#7b61ff", "#00c2a8"]), r(rng, 0.6, 1.2), rng() < 0.5)).join("")}
        ${Array.from({ length: 18 }, () => `<circle cx="${r(rng, 0, 800)}" cy="${r(rng, 0, 500)}" r="${r(rng, 4, 12)}" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/>`).join("")}
        <g transform="translate(${r(rng, 120, 680)},540)"><circle r="26" fill="#ff6f61"/><path d="M-26,0 a26,26 0 0,1 52,0" fill="#ff8a7a"/><circle cx="-8" cy="-6" r="4" fill="#fff"/><circle cx="8" cy="-6" r="4" fill="#fff"/></g>`,
        grad("sea", "#2ec4f1", "#0b5fa5"),
      ),
  },
  {
    id: "space",
    name: "Rocket in space",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#space)"/>
        ${Array.from({ length: 70 }, () => `<circle cx="${r(rng, 0, 800)}" cy="${r(rng, 0, 600)}" r="${r(rng, 1, 3)}" fill="#fff" opacity="${r(rng, 0.4, 1).toFixed(2)}"/>`).join("")}
        <circle cx="140" cy="130" r="70" fill="#ff9f43"/><ellipse cx="140" cy="130" rx="115" ry="22" fill="none" stroke="#ffd59e" stroke-width="10" transform="rotate(-15 140 130)"/>
        <circle cx="660" cy="480" r="110" fill="#4dd0e1"/><circle cx="620" cy="450" r="22" fill="#26a6b8"/><circle cx="700" cy="520" r="14" fill="#26a6b8"/>
        <circle cx="620" cy="120" r="30" fill="#e0e0e0"/><circle cx="610" cy="110" r="6" fill="#bdbdbd"/>
        <g transform="translate(380,300) rotate(35)">
          <path d="M0,-150 C55,-90 55,40 40,90 H-40 C-55,40 -55,-90 0,-150Z" fill="#f5f5f5"/>
          <path d="M0,-150 C25,-125 35,-105 40,-90 H-40 C-35,-105 -25,-125 0,-150Z" fill="#ff4d4d"/>
          <circle cy="-30" r="24" fill="#4fc3f7" stroke="#90a4ae" stroke-width="8"/>
          <path d="M-40,40 L-80,110 L-40,90Z M40,40 L80,110 L40,90Z" fill="#ff4d4d"/>
          <path d="M-28,92 Q0,${r(rng, 190, 230)} 28,92Z" fill="#ffb300"/><path d="M-15,92 Q0,160 15,92Z" fill="#fff176"/>
        </g>
        ${star(700, 60, 20, "#fff59d")}${star(80, 500, 16, "#fff59d")}`,
        `<radialGradient id="space" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#3a2a7a"/><stop offset="1" stop-color="#0d0a26"/></radialGradient>`,
      ),
  },
  {
    id: "rainbow",
    name: "Rainbow day",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#sky2)"/>
        ${["#ff4d4d", "#ff9f1c", "#ffe14d", "#4cd964", "#38b6ff", "#5b5fff", "#b05bff"].map((c, i) => `<path d="M${80 + i * 28},520 A${320 - i * 28},${320 - i * 28} 0 0,1 ${720 - i * 28},520" stroke="${c}" stroke-width="30" fill="none"/>`).join("")}
        ${cloud(110, 500, 1.4)}${cloud(650, 500, 1.4)}${cloud(400, 110, 0.8)}
        <path d="M0,540 Q400,500 800,540 V600 H0Z" fill="#8ee07a"/>
        ${Array.from({ length: 10 }, () => `<circle cx="${r(rng, 0, 800)}" cy="${r(rng, 20, 250)}" r="${r(rng, 2, 5)}" fill="#fff" opacity=".8"/>`).join("")}`,
        grad("sky2", "#a1e3ff", "#fff3c4"),
      ),
  },
  {
    id: "balloons",
    name: "Hot air balloons",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#sunset)"/>
        <path d="M0,470 L120,330 L230,450 L360,290 L520,470 L640,340 L800,470 V600 H0Z" fill="#6a5acd" opacity=".7"/>
        <path d="M0,520 Q400,450 800,520 V600 H0Z" fill="#4caf50"/>
        ${cloud(160, 120, 0.8, "#ffe6f0")}${cloud(600, 200, 0.6, "#ffe6f0")}
        ${Array.from({ length: 4 }, (_, i) => {
          const x = 120 + i * 180 + r(rng, -30, 30);
          const y = r(rng, 140, 340);
          const s = r(rng, 0.6, 1.1);
          const [a, b] = pick(rng, [["#ff5252", "#ffeb3b"], ["#40c4ff", "#fff"], ["#7c4dff", "#ff80ab"], ["#ff9100", "#00e676"]]);
          return `<g transform="translate(${x},${y}) scale(${s})"><path d="M0,-90 C70,-90 70,10 12,50 H-12 C-70,10 -70,-90 0,-90Z" fill="${a}"/><path d="M0,-90 C25,-90 25,10 6,50 H-6 C-25,10 -25,-90 0,-90Z" fill="${b}"/><path d="M-10,50 L-10,72 M10,50 L10,72" stroke="#5d4037" stroke-width="2"/><rect x="-14" y="72" width="28" height="20" rx="3" fill="#8d6e63"/></g>`;
        }).join("")}`,
        grad("sunset", "#ffb36b", "#ffe8a8"),
      ),
  },
  {
    id: "castle",
    name: "Castle on a hill",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#sky3)"/>
        ${cloud(120, 100, 0.9)}${cloud(640, 80, 0.7)}
        <path d="M0,470 Q400,330 800,470 V600 H0Z" fill="#66bb6a"/>
        <g transform="translate(400,380)">
          <rect x="-150" y="-110" width="300" height="130" fill="#d7ccc8"/>
          ${[-150, -50, 50].map((x) => `<rect x="${x}" y="-128" width="30" height="20" fill="#d7ccc8"/>`).join("")}
          ${[-190, 130].map((x) => `<rect x="${x}" y="-190" width="60" height="210" fill="#bcaaa4"/><path d="M${x - 10},-190 L${x + 30},-260 L${x + 70},-190Z" fill="${pick(rng, ["#e91e63", "#3f51b5", "#9c27b0"])}"/><rect x="${x + 22}" y="-150" width="16" height="26" rx="8" fill="#5d4037"/>`).join("")}
          <path d="M-35,20 V-40 A35,35 0 0,1 35,-40 V20Z" fill="#6d4c41"/>
          <path d="M-160,-260 v-40 l40,12 l-40,12" fill="#ffeb3b" stroke="#795548" stroke-width="3"/>
        </g>
        ${Array.from({ length: 8 }, () => flower(r(rng, 30, 770), r(rng, 500, 560), pick(rng, ["#fff", "#ffeb3b", "#ff80ab"]), 0.7)).join("")}`,
        grad("sky3", "#81d4fa", "#e1f5fe"),
      ),
  },
  {
    id: "night",
    name: "Owl at night",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#night)"/>
        ${Array.from({ length: 50 }, () => `<circle cx="${r(rng, 0, 800)}" cy="${r(rng, 0, 380)}" r="${r(rng, 1, 2.5)}" fill="#fff"/>`).join("")}
        <circle cx="640" cy="120" r="70" fill="#fff9c4"/><circle cx="670" cy="105" r="62" fill="#1a237e"/>
        <path d="M0,520 Q200,470 400,510 T800,500 V600 H0Z" fill="#1b5e20"/>
        <path d="M120,600 C130,450 110,350 160,250 L200,250 C230,350 220,450 240,600Z" fill="#4e342e"/>
        <path d="M200,330 L520,300 L520,320 L210,360Z" fill="#5d4037"/>
        <g transform="translate(420,240)">
          <ellipse rx="62" ry="78" fill="#8d6e63"/><ellipse cy="20" rx="40" ry="50" fill="#d7ccc8"/>
          <path d="M-50,-60 L-40,-95 L-20,-70Z M50,-60 L40,-95 L20,-70Z" fill="#8d6e63"/>
          <circle cx="-24" cy="-30" r="22" fill="#fff"/><circle cx="24" cy="-30" r="22" fill="#fff"/>
          <circle cx="-22" cy="-28" r="11" fill="#212121"/><circle cx="26" cy="-28" r="11" fill="#212121"/>
          <path d="M-8,-8 L8,-8 L0,6Z" fill="#ffb300"/>
          <path d="M-20,78 v10 M-10,78 v10 M10,78 v10 M20,78 v10" stroke="#ffb300" stroke-width="5"/>
        </g>
        ${Array.from({ length: 6 }, () => `<circle cx="${r(rng, 0, 800)}" cy="${r(rng, 420, 560)}" r="4" fill="#eeff41" opacity=".9"/>`).join("")}`,
        grad("night", "#0d1b4a", "#3949ab"),
      ),
  },
  {
    id: "dino",
    name: "Friendly dinosaur",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#sky4)"/>
        <path d="M0,330 L140,170 L260,330Z" fill="#a1887f"/><path d="M110,205 L140,170 L170,205 Q140,215 110,205Z" fill="#ff7043"/>
        ${cloud(600, 110, 0.9)}
        <path d="M0,460 Q400,400 800,460 V600 H0Z" fill="#9ccc65"/>
        <g transform="translate(430,380)">
          <path d="M-170,30 Q-260,0 -300,-30 Q-230,60 -140,70Z" fill="#26a69a"/>
          <ellipse rx="170" ry="100" fill="#26a69a"/>
          <path d="M110,-40 Q150,-200 210,-210 Q270,-210 270,-160 Q260,-120 200,-130 Q170,-60 150,0Z" fill="#26a69a"/>
          <circle cx="230" cy="-175" r="10" fill="#fff"/><circle cx="233" cy="-175" r="5" fill="#212121"/>
          <path d="M240,-145 Q255,-140 265,-150" stroke="#00695c" stroke-width="4" fill="none"/>
          ${Array.from({ length: 6 }, (_, i) => `<path d="M${-120 + i * 45},-90 l18,-38 l18,38Z" fill="#ffca28"/>`).join("")}
          ${[-110, -40, 50, 120].map((x) => `<rect x="${x}" y="60" width="40" height="70" rx="12" fill="#00897b"/>`).join("")}
          ${Array.from({ length: 7 }, () => `<circle cx="${r(rng, -120, 110)}" cy="${r(rng, -40, 50)}" r="${r(rng, 8, 16)}" fill="#4db6ac"/>`).join("")}
        </g>
        ${Array.from({ length: 4 }, () => `<g transform="translate(${r(rng, 30, 760)},${r(rng, 470, 560)})"><path d="M0,0 q-10,-40 0,-60 q10,20 0,60" fill="#2e7d32"/><path d="M0,0 q-30,-25 -40,-45 q30,10 40,45 M0,0 q30,-25 40,-45 q-30,10 -40,45" fill="#43a047"/></g>`).join("")}`,
        grad("sky4", "#ffe082", "#fff8e1"),
      ),
  },
  {
    id: "garden",
    name: "Butterfly garden",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#sky5)"/>
        <path d="M0,400 Q400,340 800,400 V600 H0Z" fill="#aed581"/>
        ${Array.from({ length: 22 }, () => flower(r(rng, 20, 780), r(rng, 400, 560), pick(rng, ["#ec407a", "#ab47bc", "#ffa726", "#29b6f6", "#ef5350", "#fff"]), r(rng, 0.9, 1.5))).join("")}
        ${Array.from({ length: 4 }, () => {
          const [a, b] = pick(rng, [["#ff6f00", "#ffd54f"], ["#7e57c2", "#80deea"], ["#e91e63", "#ffcdd2"], ["#0288d1", "#b3e5fc"]]);
          return `<g transform="translate(${r(rng, 80, 720)},${r(rng, 80, 320)}) rotate(${r(rng, -25, 25)}) scale(${r(rng, 0.8, 1.4)})"><ellipse cx="-24" cy="-14" rx="26" ry="20" fill="${a}"/><ellipse cx="24" cy="-14" rx="26" ry="20" fill="${a}"/><ellipse cx="-18" cy="16" rx="16" ry="14" fill="${b}"/><ellipse cx="18" cy="16" rx="16" ry="14" fill="${b}"/><circle cx="-24" cy="-14" r="7" fill="${b}"/><circle cx="24" cy="-14" r="7" fill="${b}"/><rect x="-4" y="-28" width="8" height="54" rx="4" fill="#3e2723"/><path d="M-2,-28 q-8,-16 -14,-18 M2,-28 q8,-16 14,-18" stroke="#3e2723" stroke-width="2" fill="none"/></g>`;
        }).join("")}`,
        grad("sky5", "#b3e5fc", "#f1f8e9"),
      ),
  },
  {
    id: "cat",
    name: "Kitty and yarn",
    svg: (rng) =>
      wrap(
        `<rect width="800" height="600" fill="url(#wall)"/>
        ${Array.from({ length: 9 }, (_, i) => `<rect x="${i * 100}" y="0" width="50" height="420" fill="#fff" opacity=".18"/>`).join("")}
        <rect y="420" width="800" height="180" fill="#bc8f6f"/>
        <rect x="480" y="80" width="220" height="160" rx="10" fill="#81d4fa" stroke="#fff" stroke-width="14"/><path d="M590,80 V240 M480,160 H700" stroke="#fff" stroke-width="8"/>
        <g transform="translate(300,400)">
          <path d="M120,40 Q220,30 200,-60" stroke="${pick(rng, ["#ff9800", "#9e9e9e", "#424242"])}" stroke-width="22" fill="none" stroke-linecap="round"/>
          <ellipse cy="20" rx="130" ry="80" fill="#ffa726"/>
          <circle cx="-110" cy="-60" r="75" fill="#ffa726"/>
          <path d="M-170,-110 L-160,-180 L-115,-130Z M-50,-110 L-60,-180 L-105,-130Z" fill="#ffa726"/><path d="M-160,-125 L-157,-160 L-133,-132Z M-60,-125 L-63,-160 L-87,-132Z" fill="#ffcc80"/>
          <circle cx="-135" cy="-70" r="10" fill="#212121"/><circle cx="-85" cy="-70" r="10" fill="#212121"/>
          <path d="M-117,-45 l7,7 l7,-7Z" fill="#e91e63"/>
          <path d="M-150,-40 h-50 M-150,-32 l-45,10 M-70,-40 h50 M-70,-32 l45,10" stroke="#5d4037" stroke-width="2"/>
          <path d="M-60,0 q30,-10 60,0 M10,-10 q30,-10 60,0" stroke="#fb8c00" stroke-width="10" fill="none"/>
        </g>
        <g transform="translate(${r(rng, 560, 700)},510)"><circle r="45" fill="#e91e63"/><path d="M-40,-20 Q0,0 40,-20 M-44,5 Q0,25 44,5 M-30,-35 Q0,20 30,-35" stroke="#f48fb1" stroke-width="4" fill="none"/><path d="M40,20 Q90,60 40,80 T-60,90" stroke="#e91e63" stroke-width="4" fill="none"/></g>`,
        grad("wall", "#fff1c1", "#ffe0b2"),
      ),
  },
];

export function builtinSvgUrl(id: string, seed: number): string {
  const img = BUILTIN_IMAGES.find((b) => b.id === id) ?? BUILTIN_IMAGES[0];
  const svg = img.svg(seededRng(seed));
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
