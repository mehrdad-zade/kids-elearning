// Chess rules and a small computer player. No dependencies, no network.
// Boards without kings are allowed, because early lessons use only a few pieces.

export type Color = "w" | "b";
export type Kind = "p" | "n" | "b" | "r" | "q" | "k";
/** FEN letters: uppercase is white. */
export type Piece = "P" | "N" | "B" | "R" | "Q" | "K" | "p" | "n" | "b" | "r" | "q" | "k";

export interface State {
  /** 64 squares, a8 = 0 … h1 = 63 (the order FEN uses). */
  board: (Piece | null)[];
  turn: Color;
  castling: string;
  ep: number; // en passant target square, or -1
  half: number;
  full: number;
}
export interface Move {
  from: number;
  to: number;
  piece: Piece;
  captured?: Piece;
  promo?: Kind;
  flag?: "ep" | "castle" | "double";
}

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
export const VALUE: Record<Kind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const NAME: Record<Kind, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

export const colorOf = (p: Piece): Color => (p < "a" ? "w" : "b");
export const kindOf = (p: Piece) => p.toLowerCase() as Kind;
export const other = (c: Color): Color => (c === "w" ? "b" : "w");
export const mk = (k: Kind, c: Color) => (c === "w" ? k.toUpperCase() : k) as Piece;
export const sqName = (i: number) => "abcdefgh"[i & 7] + (8 - (i >> 3));
export const sqIndex = (s: string) => "abcdefgh".indexOf(s[0]) + (8 - Number(s[1])) * 8;
export const uci = (m: Pick<Move, "from" | "to" | "promo">) => sqName(m.from) + sqName(m.to) + (m.promo ?? "");

export function parseFen(fen: string): State {
  const [rows, turn = "w", castling = "-", ep = "-", half = "0", full = "1"] = fen.trim().split(/\s+/);
  const board: (Piece | null)[] = [];
  for (const ch of rows.replaceAll("/", "")) {
    if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) board.push(null);
    else board.push(ch as Piece);
  }
  if (board.length !== 64) throw new Error(`Bad FEN: ${fen}`);
  return { board, turn: turn as Color, castling: castling === "-" ? "" : castling, ep: ep === "-" ? -1 : sqIndex(ep), half: Number(half), full: Number(full) };
}
export function toFen(s: State): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let row = "";
    let gap = 0;
    for (let f = 0; f < 8; f++) {
      const p = s.board[r * 8 + f];
      if (!p) gap++;
      else {
        row += (gap || "") + p;
        gap = 0;
      }
    }
    rows.push(row + (gap || ""));
  }
  return `${rows.join("/")} ${s.turn} ${s.castling || "-"} ${s.ep < 0 ? "-" : sqName(s.ep)} ${s.half} ${s.full}`;
}

// ---------- moves ----------
type Dir = readonly [number, number]; // [file, row]
const STRAIGHT: Dir[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const DIAGONAL: Dir[] = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const ALL = [...STRAIGHT, ...DIAGONAL];
const JUMPS: Dir[] = [[1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]];

/** For every square and direction, the squares passed through in order. */
const rays = (dirs: Dir[], steps: number) =>
  Array.from({ length: 64 }, (_, i) =>
    dirs.map(([df, dr]) => {
      const out: number[] = [];
      let f = (i & 7) + df;
      let r = (i >> 3) + dr;
      for (let n = 0; n < steps && f >= 0 && f < 8 && r >= 0 && r < 8; n++, f += df, r += dr) out.push(r * 8 + f);
      return out;
    }).filter((x) => x.length),
  );
const RAYS: Record<"b" | "r" | "q", number[][][]> = { b: rays(DIAGONAL, 8), r: rays(STRAIGHT, 8), q: rays(ALL, 8) };
const KNIGHT = rays(JUMPS, 1).map((x) => x.flat());
const KING = rays(ALL, 1).map((x) => x.flat());

/** Squares holding a `by` piece that attacks `sq`. */
export function attackers(board: State["board"], sq: number, by: Color): number[] {
  const out: number[] = [];
  const f = sq & 7;
  const pr = sq + (by === "w" ? 8 : -8); // the row a pawn attacks from
  if (pr >= 0 && pr < 64) {
    const pawn = mk("p", by);
    if (f > 0 && board[pr - 1] === pawn) out.push(pr - 1);
    if (f < 7 && board[pr + 1] === pawn) out.push(pr + 1);
  }
  const n = mk("n", by);
  for (const t of KNIGHT[sq]) if (board[t] === n) out.push(t);
  const k = mk("k", by);
  for (const t of KING[sq]) if (board[t] === k) out.push(t);
  const q = mk("q", by);
  for (const kind of ["b", "r"] as const) {
    const p = mk(kind, by);
    for (const ray of RAYS[kind][sq])
      for (const t of ray) {
        const x = board[t];
        if (!x) continue;
        if (x === p || x === q) out.push(t);
        break;
      }
  }
  return out;
}
export const isAttacked = (board: State["board"], sq: number, by: Color) => attackers(board, sq, by).length > 0;
export const kingSquare = (s: State, c: Color) => s.board.indexOf(mk("k", c));
export function inCheck(s: State, c: Color = s.turn) {
  const k = kingSquare(s, c);
  return k >= 0 && isAttacked(s.board, k, other(c));
}

function pseudoMoves(s: State, capturesOnly = false): Move[] {
  const out: Move[] = [];
  const { board, turn } = s;
  const enemy = other(turn);
  const fwd = turn === "w" ? -8 : 8;
  const homeRow = turn === "w" ? 6 : 1;
  const lastRow = turn === "w" ? 0 : 7;
  for (let from = 0; from < 64; from++) {
    const piece = board[from];
    if (!piece || colorOf(piece) !== turn) continue;
    const kind = kindOf(piece);
    const add = (to: number) => {
      const captured = board[to] ?? undefined;
      if (captured ? colorOf(captured) === enemy : !capturesOnly) out.push({ from, to, piece, captured });
    };
    if (kind === "p") {
      const push = (to: number, captured?: Piece, flag?: Move["flag"]) => {
        if (to >> 3 === lastRow) for (const promo of ["q", "r", "b", "n"] as Kind[]) out.push({ from, to, piece, captured, promo });
        else out.push({ from, to, piece, captured, flag });
      };
      const one = from + fwd;
      if (one < 0 || one > 63) continue;
      if (!board[one] && (!capturesOnly || one >> 3 === lastRow)) {
        push(one);
        if (!capturesOnly && from >> 3 === homeRow && !board[one + fwd]) push(one + fwd, undefined, "double");
      }
      for (const df of [-1, 1]) {
        const f = (from & 7) + df;
        if (f < 0 || f > 7) continue;
        const to = one + df;
        const x = board[to];
        if (x && colorOf(x) === enemy) push(to, x);
        else if (to === s.ep && !x) push(to, mk("p", enemy), "ep");
      }
    } else if (kind === "n") KNIGHT[from].forEach(add);
    else if (kind === "k") {
      KING[from].forEach(add);
      if (capturesOnly || from !== (turn === "w" ? 60 : 4)) continue;
      const rook = mk("r", turn);
      const free = (...xs: number[]) => xs.every((i) => !board[i]);
      const safe = (...xs: number[]) => xs.every((i) => !isAttacked(board, i, enemy));
      if (s.castling.includes(mk("k", turn)) && board[from + 3] === rook && free(from + 1, from + 2) && safe(from, from + 1, from + 2))
        out.push({ from, to: from + 2, piece, flag: "castle" });
      if (s.castling.includes(mk("q", turn)) && board[from - 4] === rook && free(from - 1, from - 2, from - 3) && safe(from, from - 1, from - 2))
        out.push({ from, to: from - 2, piece, flag: "castle" });
    } else
      for (const ray of RAYS[kind][from])
        for (const to of ray) {
          add(to);
          if (board[to]) break;
        }
  }
  return out;
}

const RIGHTS: Record<number, string> = { 60: "KQ", 63: "K", 56: "Q", 4: "kq", 7: "k", 0: "q" };

/** Play a move (assumed to come from legalMoves). Returns a new state. */
export function applyMove(s: State, m: Move): State {
  const board = s.board.slice();
  board[m.from] = null;
  board[m.to] = m.promo ? mk(m.promo, s.turn) : m.piece;
  if (m.flag === "ep") board[m.to + (s.turn === "w" ? 8 : -8)] = null;
  if (m.flag === "castle") {
    const short = m.to > m.from;
    board[short ? m.to + 1 : m.to - 2] = null;
    board[short ? m.to - 1 : m.to + 1] = mk("r", s.turn);
  }
  let castling = s.castling;
  if (castling) for (const i of [m.from, m.to]) for (const r of RIGHTS[i] ?? "") castling = castling.replace(r, "");
  return {
    board,
    turn: other(s.turn),
    castling,
    ep: m.flag === "double" ? (m.from + m.to) / 2 : -1,
    half: m.captured || kindOf(m.piece) === "p" ? 0 : s.half + 1,
    full: s.full + (s.turn === "b" ? 1 : 0),
  };
}

export function legalMoves(s: State, from?: number): Move[] {
  return pseudoMoves(s).filter((m) => (from === undefined || m.from === from) && !inCheck(applyMove(s, m), s.turn));
}
export function findMove(s: State, text: string): Move | undefined {
  return legalMoves(s).find((m) => uci(m) === text);
}
/** Play "e2e4" style moves; throws if one is not legal. */
export function play(s: State, ...moves: string[]): State {
  for (const t of moves) {
    const m = findMove(s, t);
    if (!m) throw new Error(`Illegal move ${t} in ${toFen(s)}`);
    s = applyMove(s, m);
  }
  return s;
}

export type Status = "playing" | "check" | "checkmate" | "stalemate" | "material" | "fifty" | "repetition";
export const positionKey = (s: State) => toFen(s).split(" ").slice(0, 4).join(" ");

export function status(s: State, history: State[] = []): Status {
  const checked = inCheck(s);
  if (!legalMoves(s).length) return checked ? "checkmate" : "stalemate";
  const rest = s.board.filter((p) => p && kindOf(p) !== "k") as Piece[];
  if (kingSquare(s, "w") >= 0 && (!rest.length || (rest.length === 1 && "bn".includes(kindOf(rest[0]))))) return "material";
  if (s.half >= 100) return "fifty";
  const key = positionKey(s);
  if (history.filter((h) => positionKey(h) === key).length >= 3) return "repetition";
  return checked ? "check" : "playing";
}

// ---------- the computer player ----------
const CP: Record<Kind, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
export const MATE = 100000;
const center = (i: number) => {
  const f = i & 7;
  const r = i >> 3;
  return Math.min(f, 7 - f) + Math.min(r, 7 - r); // 0 in a corner, 6 in the middle
};

/** Score in centipawns for the side to move. */
export function evaluate(s: State): number {
  let score = 0;
  let wMat = 0;
  let bMat = 0;
  let wk = -1;
  let bk = -1;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p) continue;
    const white = p < "a";
    const k = kindOf(p);
    if (k === "k") {
      if (white) wk = i;
      else bk = i;
      continue;
    }
    const row = white ? 7 - (i >> 3) : i >> 3; // rows walked from home
    let v = CP[k];
    if (white) wMat += v;
    else bMat += v;
    if (k === "p") v += [0, 0, 4, 12, 25, 45, 80, 0][row] + ((i & 7) === 3 || (i & 7) === 4 ? (row >= 3 ? 14 : -8) : 0);
    else if (k === "n") v += center(i) * 9 - (row === 0 ? 12 : 0);
    else if (k === "b") v += center(i) * 5 - (row === 0 ? 14 : 0);
    else if (k === "r") v += row === 6 ? 15 : center(i) > 2 ? 3 : 0;
    else v += center(i) * 2;
    score += white ? v : -v;
  }
  if (wk >= 0 && bk >= 0) {
    const endgame = wMat + bMat < 2600;
    if (endgame) {
      score += (center(wk) - center(bk)) * 6;
      // With a winning ending, push the lonely king to the edge and walk closer.
      const lead = wMat - bMat;
      if (Math.abs(lead) >= 400) {
        const loser = lead > 0 ? bk : wk;
        const dist = Math.max(Math.abs((wk & 7) - (bk & 7)), Math.abs((wk >> 3) - (bk >> 3)));
        score += Math.sign(lead) * ((6 - center(loser)) * 22 + (8 - dist) * 14);
      }
    } else {
      const safe = (k: number, home: number) => (k >> 3 !== home ? -45 : (k & 7) >= 6 || (k & 7) <= 2 ? 32 : 0);
      score += safe(wk, 7) - safe(bk, 0);
    }
  }
  return s.turn === "w" ? score : -score;
}

const order = (m: Move) => (m.captured ? 10 * CP[kindOf(m.captured)] - CP[kindOf(m.piece)] + 10000 : 0) + (m.promo ? CP[m.promo] : 0);
interface Budget {
  nodes: number;
}

function quiesce(s: State, alpha: number, beta: number, b: Budget, depth = 6): number {
  b.nodes--;
  const stand = evaluate(s);
  if (stand >= beta || depth === 0 || b.nodes < 0) return stand;
  alpha = Math.max(alpha, stand);
  for (const m of pseudoMoves(s, true).sort((x, y) => order(y) - order(x))) {
    const next = applyMove(s, m);
    if (inCheck(next, s.turn)) continue;
    const v = -quiesce(next, -beta, -alpha, b, depth - 1);
    if (v >= beta) return v;
    alpha = Math.max(alpha, v);
  }
  return alpha;
}

function negamax(s: State, depth: number, alpha: number, beta: number, b: Budget, ply: number): number {
  const checked = inCheck(s);
  if (depth <= 0 && !(checked && ply < 6)) return quiesce(s, alpha, beta, b);
  b.nodes--;
  let best = -Infinity;
  for (const m of pseudoMoves(s).sort((x, y) => order(y) - order(x))) {
    const next = applyMove(s, m);
    if (inCheck(next, s.turn)) continue;
    const v = -negamax(next, b.nodes < 0 ? 0 : depth - 1, -beta, -alpha, b, ply + 1);
    if (v > best) best = v;
    if (best >= beta) return best;
    if (best > alpha) alpha = best;
  }
  if (best === -Infinity) return checked ? -MATE + ply : 0;
  return best;
}

export interface Scored {
  move: Move;
  score: number;
}
/** Every legal move with its score for the side to move, best first. */
export function scoreMoves(s: State, depth: number, nodes = 60000): Scored[] {
  const moves = legalMoves(s);
  const each = Math.ceil(nodes / Math.max(1, moves.length));
  return moves
    .map((move) => ({ move, score: -negamax(applyMove(s, move), depth - 1, -Infinity, Infinity, { nodes: each }, 1) }))
    .sort((a, b) => b.score - a.score);
}

export type Level = 1 | 2 | 3 | 4;
const LEVELS: Record<Level, { depth: number; noise: number; random: number }> = {
  1: { depth: 0, noise: 220, random: 0.45 },
  2: { depth: 1, noise: 110, random: 0.15 },
  3: { depth: 2, noise: 35, random: 0 },
  4: { depth: 3, noise: 8, random: 0 },
};

/** The computer's move for a level. `history` helps it avoid repeating itself. */
export function chooseMove(s: State, level: Level, rng: () => number = Math.random, history: State[] = []): Move | null {
  const cfg = LEVELS[level];
  const moves = legalMoves(s);
  if (!moves.length) return null;
  if (rng() < cfg.random) return moves[Math.floor(rng() * moves.length)];
  const scored = cfg.depth
    ? scoreMoves(s, cfg.depth)
    : moves.map((move) => ({ move, score: -evaluate(applyMove(s, move)) }));
  const seen = new Set(history.map(positionKey));
  let best = scored[0];
  let bestV = -Infinity;
  for (const x of scored) {
    const v = x.score + (rng() - 0.5) * 2 * cfg.noise - (x.score > 50 && seen.has(positionKey(applyMove(s, x.move))) ? 120 : 0);
    if (v > bestV) {
      bestV = v;
      best = x;
    }
  }
  return best.move;
}

// ---------- pawn race (a mini-game without kings) ----------
/** Who won the pawn race: a colour, "draw" when nobody can move, or null while playing. */
export function pawnRaceResult(s: State): Color | "draw" | null {
  for (let f = 0; f < 8; f++) {
    if (s.board[f] && colorOf(s.board[f]!) === "w") return "w";
    if (s.board[56 + f] && colorOf(s.board[56 + f]!) === "b") return "b";
  }
  const has = (c: Color) => s.board.some((p) => p && colorOf(p) === c);
  if (!has("b")) return "w";
  if (!has("w")) return "b";
  return legalMoves(s).length ? null : "draw";
}
function raceScore(s: State, depth: number, alpha: number, beta: number): number {
  const r = pawnRaceResult(s);
  if (r === "draw") return 0;
  if (r) return r === s.turn ? 1000 + depth : -1000 - depth;
  if (!depth) return evaluate(s) / 10;
  for (const m of pseudoMoves(s)) {
    if (m.promo && m.promo !== "q") continue;
    alpha = Math.max(alpha, -raceScore(applyMove(s, m), depth - 1, -beta, -alpha));
    if (alpha >= beta) break;
  }
  return alpha;
}
export function pawnRaceMove(s: State, depth: number, noise: number, rng: () => number = Math.random): Move | null {
  let best: Move | null = null;
  let bestV = -Infinity;
  for (const m of legalMoves(s)) {
    const v = -raceScore(applyMove(s, m), depth, -Infinity, Infinity) + (rng() - 0.5) * noise;
    if (v > bestV) {
      bestV = v;
      best = m;
    }
  }
  return best;
}
