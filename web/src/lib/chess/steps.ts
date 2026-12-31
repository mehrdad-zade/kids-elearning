// The building blocks of lessons and practice: what a step looks like and when a move solves it.
import {
  applyMove, colorOf, inCheck, kindOf, legalMoves, findMove, mk, other, parseFen, sqIndex, sqName, status, toFen, uci, VALUE,
  type Color, type Kind, type Move, type State, type Status,
} from "./engine";
import { moveGain, threats } from "./coach";

export type Goal = "mate" | "check" | "free" | "escape" | "rescue" | "nomate" | "promote";
/** A checkable claim behind a quiz answer. The tests ask the engine whether it is true. */
export interface Fact {
  legal?: [string, boolean];
  status?: Status;
  goodTake?: [string, boolean];
}
interface Base {
  say: string;
  /** Leave out to continue from the position the previous step ended in. */
  fen?: string;
  arrows?: string[];
  danger?: string[]; // red arrows
  marks?: string[];
  skill?: Skill;
}
export type Step =
  | (Base & { t: "tell"; dots?: string })
  | (Base & { t: "move"; want?: string[]; goal?: Goal; show?: boolean; why: string; nope?: string; reply?: string })
  | (Base & { t: "tap"; squares?: string[]; movesOf?: string; why: string })
  | (Base & { t: "stars"; piece: string; stars: string[]; why: string })
  | (Base & { t: "quiz"; options: string[]; answer: number; why: string; fact?: Fact })
  | (Base & { t: "play"; mode: "pawns" | "mate" | "game"; why: string });
export type StepOf<T extends Step["t"]> = Extract<Step, { t: T }>;

export const SKILLS = {
  board: "Square names",
  rook: "Rook moves",
  bishop: "Bishop moves",
  queen: "Queen moves",
  king: "King moves",
  knight: "Knight moves",
  pawn: "Pawn moves",
  promote: "Pawn to queen",
  setup: "Setting up",
  values: "What pieces are worth",
  free: "Taking free pieces",
  safe: "Keeping pieces safe",
  trade: "Good and bad trades",
  check: "Giving check",
  escape: "Getting out of check",
  mate: "Checkmate in one",
  status: "Check, checkmate or stalemate",
  castle: "Castling",
  passant: "En passant",
  fork: "Forks",
  pin: "Pins",
  skewer: "Skewers",
  discover: "Surprise attacks",
  opening: "Good first moves",
  think: "Looking before moving",
} as const;
export type Skill = keyof typeof SKILLS;

/** pos("Kg1 Ra1", "Kg8 Pf7") makes a FEN from piece lists: white first, then black. */
export function pos(white: string, black = "", o: { turn?: Color; castling?: string; ep?: string } = {}): string {
  const s = parseFen(`8/8/8/8/8/8/8/8 ${o.turn ?? "w"} ${o.castling ?? "-"} ${o.ep ?? "-"} 0 1`);
  for (const [list, c] of [[white, "w"], [black, "b"]] as [string, Color][])
    for (const p of list.split(/\s+/).filter(Boolean)) {
      const i = sqIndex(p.slice(1));
      if (s.board[i]) throw new Error(`Two pieces on ${p.slice(1)}`);
      s.board[i] = mk(p[0].toLowerCase() as Kind, c);
    }
  return toFen(s);
}

/** Give the turn back to `c`, for steps where only the child moves. */
export const keepTurn = (s: State, c: Color): State => (s.turn === c ? s : { ...s, turn: c, ep: -1 });

const hasMateInOne = (s: State) => legalMoves(s).some((m) => status(applyMove(s, m)) === "checkmate");

export function solves(step: StepOf<"move">, s: State, m: Move): boolean {
  if (step.want) return step.want.includes(uci(m));
  const next = applyMove(s, m);
  switch (step.goal) {
    case "mate":
      return status(next) === "checkmate";
    case "check":
      return inCheck(next) && !threats(next, s.turn).some((t) => t.target === m.to);
    case "free":
      return !!m.captured && moveGain(s, m) >= VALUE[kindOf(m.captured)];
    case "rescue":
      return threats(next, s.turn).length === 0;
    case "nomate":
      return !hasMateInOne(next);
    case "promote":
      return m.promo === "q";
    default:
      return true; // "escape": every legal move gets out of check
  }
}
/** A move to show as the hint arrow. */
export const solution = (step: StepOf<"move">, s: State): Move | undefined =>
  step.want ? findMove(s, step.want[0]) : legalMoves(s).find((m) => solves(step, s, m));

export function tapTargets(step: StepOf<"tap">, s: State): number[] {
  if (step.squares) return step.squares.map(sqIndex);
  return [...new Set(legalMoves(s, sqIndex(step.movesOf!)).map((m) => m.to))];
}

/** The shortest way to collect all the stars (list of moves), or null when it takes more than `limit`. */
export function starPath(s: State, piece: number, stars: number[], limit = 8): Move[] | null {
  const c = colorOf(s.board[piece]!);
  const full = (1 << stars.length) - 1;
  let layer: { st: State; at: number; got: number; path: Move[] }[] = [{ st: s, at: piece, got: 0, path: [] }];
  const seen = new Set([`${piece}|0`]);
  for (let n = 1; n <= limit; n++) {
    const next: typeof layer = [];
    for (const { st, at, got, path } of layer)
      for (const m of legalMoves(st, at)) {
        const i = stars.indexOf(m.to);
        const g = i < 0 ? got : got | (1 << i);
        if (g === full) return [...path, m];
        const key = `${m.to}|${g}`;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ st: keepTurn(applyMove(st, m), c), at: m.to, got: g, path: [...path, m] });
      }
    layer = next;
  }
  return null;
}
export const starPar = (...a: Parameters<typeof starPath>) => starPath(...a)?.length ?? null;

/** The position each step starts from. */
export function stepStates(steps: Step[]): State[] {
  const out: State[] = [];
  let cur = parseFen("8/8/8/8/8/8/8/8 w - - 0 1");
  for (const st of steps) {
    if (st.fen) cur = parseFen(st.fen);
    out.push(cur);
    if (st.t === "move") {
      const m = solution(st, cur);
      if (!m) throw new Error(`No solution: ${st.say} (${toFen(cur)})`);
      const mine = cur.turn;
      cur = applyMove(cur, m);
      if (st.reply) {
        const r = findMove(cur, st.reply);
        if (!r) throw new Error(`Bad reply ${st.reply}: ${st.say}`);
        cur = applyMove(cur, r);
      }
      cur = keepTurn(cur, mine);
    }
  }
  return out;
}

// ---------- left-right mirror, for more variety in practice ----------
export const mirrorSq = (sq: string) => sqName(sqIndex(sq) ^ 7);
export const mirrorMove = (m: string) => mirrorSq(m.slice(0, 2)) + mirrorSq(m.slice(2, 4)) + m.slice(4);
export function mirrorFen(fen: string): string {
  const s = parseFen(fen);
  return toFen({ ...s, board: s.board.map((_, i) => s.board[i ^ 7]), castling: "", ep: s.ep < 0 ? -1 : s.ep ^ 7 });
}
