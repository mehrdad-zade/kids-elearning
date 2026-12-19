// Generates exactly N jigsaw pieces for a W x H board. Rows may hold different
// numbers of pieces so any N works; horizontal edges are split into segments
// wherever a vertical cut from the row above or below meets them.

import { seededRng } from "./mathGen";

export interface Piece {
  id: number;
  row: number;
  col: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  path: string; // closed SVG path in board coordinates
  cx: number; // center, for snapping
  cy: number;
}

type Pt = [number, number];

export function rowCounts(n: number, aspect: number): number[] {
  if (n <= 0) return [];
  let rows = Math.max(1, Math.round(Math.sqrt(n / aspect)));
  rows = Math.min(rows, n);
  const base = Math.floor(n / rows);
  const extra = n % rows;
  // spread the longer rows out (alternating) so the board looks balanced
  const counts = Array.from({ length: rows }, () => base);
  for (let i = 0; i < extra; i++) counts[Math.floor(((i + 0.5) * rows) / extra)] += 1;
  return counts;
}

// Tab outline in local coordinates: x in [-0.5, 0.5] across the knob, y outward. Cubic segments.
const KNOB: [Pt, Pt, Pt][] = [
  [[-0.1, 0], [-0.08, 0.04], [-0.11, 0.09]],
  [[-0.17, 0.18], [-0.08, 0.26], [0, 0.26]],
  [[0.08, 0.26], [0.17, 0.18], [0.11, 0.09]],
  [[0.08, 0.04], [0.1, 0], [0.14, 0]],
];

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

/** Points from a to b (excluding a, including b) with a knob of `size`, bulging toward `sign` side. */
function edgePoints(a: Pt, b: Pt, sign: number, size: number): Pt[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (sign === 0 || len < size * 0.75) return [b];
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  const nx = -uy * sign;
  const ny = ux * sign;
  const mid = len / 2;
  const toWorld = ([x, y]: Pt): Pt => {
    const along = mid + x * size;
    const out = y * size;
    return [a[0] + ux * along + nx * out, a[1] + uy * along + ny * out];
  };
  const pts: Pt[] = [toWorld([-0.14, 0])];
  let prev: Pt = [-0.14, 0];
  for (const [c1, c2, end] of KNOB) {
    const seg = cubic(prev, c1, c2, end, 8);
    pts.push(...seg.map(toWorld));
    prev = end;
  }
  pts.push(b);
  return pts;
}

export function makePieces(n: number, W: number, H: number, opts: { seed: number; shape: "jigsaw" | "square" }): Piece[] {
  const counts = rowCounts(n, W / H);
  const rows = counts.length;
  const rng = seededRng(opts.seed);
  const rowH = H / Math.max(1, rows);
  const cuts = counts.map((c) => Array.from({ length: c + 1 }, (_, i) => (i * W) / c));
  const flat = opts.shape === "square";
  const sz = (len: number, other: number) => Math.min(len, other) * 0.9;

  // vertical edges: sign per (row, cut index)
  const vSign = counts.map((c) => Array.from({ length: c + 1 }, () => (flat ? 0 : rng() < 0.5 ? 1 : -1)));
  // horizontal edges between row r-1 and r: segments split at union of cuts
  const hSeg: { xs: number[]; signs: number[] }[] = [];
  for (let r = 1; r < rows; r++) {
    const xs = [...new Set([...cuts[r - 1], ...cuts[r]].map((x) => Math.round(x * 1000) / 1000))].sort((a, b) => a - b);
    hSeg[r] = { xs, signs: xs.slice(1).map(() => (flat ? 0 : rng() < 0.5 ? 1 : -1)) };
  }

  const pieces: Piece[] = [];
  let id = 0;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const y1 = (r + 1) * rowH;
    for (let c = 0; c < counts[r]; c++) {
      const x0 = cuts[r][c];
      const x1 = cuts[r][c + 1];
      const pw = x1 - x0;
      const pts: Pt[] = [[x0, y0]];
      // top edge, left -> right
      if (r === 0) pts.push([x1, y0]);
      else {
        const { xs, signs } = hSeg[r];
        for (let i = 0; i < xs.length - 1; i++) {
          if (xs[i] < x0 - 0.01 || xs[i + 1] > x1 + 0.01) continue;
          pts.push(...edgePoints([xs[i], y0], [xs[i + 1], y0], signs[i], sz(xs[i + 1] - xs[i], rowH)));
        }
      }
      // right edge, top -> bottom
      if (c === counts[r] - 1) pts.push([x1, y1]);
      else pts.push(...edgePoints([x1, y0], [x1, y1], vSign[r][c + 1], sz(rowH, Math.min(pw, (cuts[r][c + 2] ?? x1) - x1))));
      // bottom edge, right -> left (traverse the shared edge reversed)
      if (r === rows - 1) pts.push([x0, y1]);
      else {
        const { xs, signs } = hSeg[r + 1];
        const segs: Pt[][] = [];
        for (let i = 0; i < xs.length - 1; i++) {
          if (xs[i] < x0 - 0.01 || xs[i + 1] > x1 + 0.01) continue;
          const fwd = [[xs[i], y1] as Pt, ...edgePoints([xs[i], y1], [xs[i + 1], y1], signs[i], sz(xs[i + 1] - xs[i], rowH))];
          segs.push(fwd.reverse());
        }
        for (const s of segs.reverse()) pts.push(...s.slice(1));
      }
      // left edge, bottom -> top
      if (c === 0) pts.push([x0, y0]);
      else {
        const fwd = [[x0, y0] as Pt, ...edgePoints([x0, y0], [x0, y1], vSign[r][c], sz(rowH, Math.min(pw, x0 - cuts[r][c - 1])))];
        pts.push(...fwd.reverse().slice(1));
      }
      const path = "M" + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("L") + "Z";
      pieces.push({ id: id++, row: r, col: c, x0, y0, x1, y1, path, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
    }
  }
  return pieces;
}
