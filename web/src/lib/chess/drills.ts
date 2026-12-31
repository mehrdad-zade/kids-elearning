// Practice questions. Simple ones are made up on the spot and checked by the engine;
// tactics come from a small hand-made pool that is also flipped left to right for variety.
import { START_FEN, inCheck, kindOf, legalMoves, mk, NAME, parseFen, sqName, status, toFen, VALUE, findMove, type Kind, type State } from "./engine";
import { moveGain } from "./coach";
import { mirrorFen, mirrorMove, pos, solves, starPar, type Skill, type Step, type StepOf } from "./steps";

type Rng = () => number;
const pick = <T,>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)];
const shuffled = <T,>(rng: Rng, xs: readonly T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const EMPTY = pos("");
const PRAISE = ["Yes!", "Super!", "You got it!", "Great job!", "That's right!", "Wonderful!"];

/** Keep trying random positions until one fits. */
function tryFor<T>(make: () => T | null, fallback: T): T {
  for (let i = 0; i < 400; i++) {
    const x = make();
    if (x) return x;
  }
  return fallback;
}
const blank = (): State => parseFen(EMPTY);
/** Put pieces on random different squares (pawns stay off the first and last rows). */
function scatter(rng: Rng, white: Kind[], black: Kind[]): { s: State; w: number[]; b: number[] } {
  const s = blank();
  const put = (k: Kind, c: "w" | "b") => {
    for (;;) {
      const i = Math.floor(rng() * 64);
      if (s.board[i] || (k === "p" && (i < 8 || i > 55))) continue;
      s.board[i] = mk(k, c);
      return i;
    }
  };
  const w = white.map((k) => put(k, "w"));
  const b = black.map((k) => put(k, "b"));
  return { s, w, b };
}

const MOVE_TIP: Record<Kind, string> = {
  p: "Pawns walk straight and take slanted.",
  n: "Two squares straight, then one to the side.",
  b: "Bishops slide slanted.",
  r: "Rooks slide straight.",
  q: "Queens slide straight or slanted.",
  k: "The king takes one step, and never into danger.",
};

/** "Which piece can it take?" with exactly one right answer. */
function takeOne(rng: Rng, k: Kind): Step {
  const fen = tryFor(() => {
    const { s, w } = scatter(rng, [k], ["p", "n", "b"]);
    const takes = legalMoves(s, w[0]).filter((m) => m.captured);
    return takes.length === 1 ? { fen: toFen(s), want: sqName(takes[0].from) + sqName(takes[0].to) } : null;
  }, { fen: pos("Qd4", "Pd7 Nb5 Bg2"), want: "d4d7" });
  return { t: "move", fen: fen.fen, want: [fen.want], say: `Which black piece can your ${NAME[k]} take?`, why: pick(rng, PRAISE), nope: MOVE_TIP[k] };
}
function starHunt(rng: Rng, k: Kind): Step {
  const r = tryFor(() => {
    const { s, w } = scatter(rng, [k, "p", "p"], []);
    const free = shuffled(rng, s.board.flatMap((p, i) => (p ? [] : [i]))).slice(0, 2);
    const par = starPar(s, w[0], free, 4);
    return par && par > 1 ? { fen: toFen(s), piece: sqName(w[0]), stars: free.map(sqName) } : null;
  }, { fen: pos(`${k.toUpperCase()}d4`), piece: "d4", stars: [k === "n" ? "e6" : k === "b" ? "e5" : "d5"] });
  return { t: "stars", ...r, say: `Catch the stars with your ${NAME[k]}!`, why: pick(rng, PRAISE) };
}
function tapMoves(rng: Rng, k: Kind): Step {
  const r = tryFor(() => {
    const { s, w } = scatter(rng, [k, "p"], k === "k" ? ["r"] : ["p"]);
    if (inCheck(s)) return null;
    const n = legalMoves(s, w[0]).length;
    return n >= 2 && n <= 6 ? { fen: toFen(s), sq: sqName(w[0]) } : null;
  }, { fen: pos(`${k.toUpperCase()}a1`), sq: "a1" });
  return { t: "tap", fen: r.fen, movesOf: r.sq, say: `Tap all the squares this ${NAME[k]} can go to.`, why: `${pick(rng, PRAISE)} ${MOVE_TIP[k]}` };
}

// ---------- hand-made pools ----------
export const MATE_POOL = [
  pos("Ra1 Kg1", "Kg8 Pf7 Pg7 Ph7"),
  pos("Qa7 Kg6", "Kg8"),
  pos("Rh6 Rg7 Kc1", "Kd8"),
  "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w - - 0 1",
  pos("Ng5 Kc1", "Kh8 Rg8 Pg7 Ph7"),
  pos("Qd3 Bc2 Kg1", "Kg8 Pf7 Pg7 Rf8"),
  pos("Rd1 Bh6 Kg1", "Kg8 Pf7 Ph7"),
  pos("Qb3 Kc6", "Ka8"),
  pos("Rb1 Kg6", "Kh8"),
  pos("Qg4 Nf5 Kg1", "Kg8 Pf7 Pg7 Ph7 Rf8"),
  pos("Qh6 Pf6 Kg1", "Kg8 Pf7 Pg6 Ph7 Rf8"),
  pos("Ne7 Re1 Kc1", "Kh7 Pg7"),
  pos("Qe2 Kg1 Pf2 Pg2 Ph2", "Kg8 Pf7 Pg7 Ph7 Rb2"),
];
export const STATUS_POOL = [
  // checkmates
  pos("Ra8 Kg1", "Kg8 Pf7 Pg7 Ph7", { turn: "b" }),
  pos("Qg7 Kg6", "Kh8", { turn: "b" }),
  pos("Rh8 Rg7 Kc1", "Kd8", { turn: "b" }),
  pos("Qb7 Kc6", "Ka8", { turn: "b" }),
  // stalemates
  pos("Qf7 Kg6", "Kh8", { turn: "b" }),
  pos("Kb6 Pa7", "Ka8", { turn: "b" }),
  pos("Kd6 Pd7", "Kd8", { turn: "b" }),
  pos("Qc7 Kg1", "Ka8", { turn: "b" }),
  // only check
  pos("Ra8 Kg1", "Kg8 Pf7 Pg7", { turn: "b" }),
  pos("Bb5 Kg1", "Ke8 Pa7", { turn: "b" }),
  pos("Qe2 Kg1", "Ke8 Bc8", { turn: "b" }),
  pos("Nf6 Kg1", "Kg8 Pg7", { turn: "b" }),
];
const ESCAPE_POOL = [
  pos("Ke1", "Re8 Kg8"),
  pos("Kg1 Pf2 Pg2 Ph2 Bd3", "Re1 Kg8"),
  pos("Kg1 Pf2 Pg2 Ph2 Ra1", "Re1 Kg8"),
  pos("Ke1 Pd2 Pf2 Bf1 Qd1", "Re7 Kg8"),
  pos("Kc1 Rh2 Pb2", "Bf4 Kg8"),
  pos("Ke4 Rd1", "Nf6 Kg8"),
  pos("Kg1 Pg2 Ph2 Nc3", "Qb6 Kg8"),
];
const SAFE_POOL = [
  pos("Nd4 Kg1", "Pe5 Pd6 Kg8"),
  pos("Bc4 Kg1 Pf2 Pg2 Ph2 Pa2", "Pd5 Pe6 Kg8 Pg7"),
  pos("Qd1 Ph3 Kg1", "Bg4 Kg8"),
  pos("Rd4 Kg1 Pg2", "Bf6 Kg8 Pg7"),
  pos("Nc3 Kg1 Pa2 Ph2", "Pb4 Pa5 Kg8"),
  pos("Rb1 Kg1 Pg2 Ph2", "Bf5 Kg8 Pg6"),
  pos("Be4 Kg1 Pd3", "Re8 Kg8 Pf7"),
];
/** A position and a capture: is taking a good idea? The engine knows the answer. */
export const TRADE_POOL: [string, string][] = [
  [pos("Rd1 Kg1", "Nd5 Pe6 Kg8"), "d1d5"],
  [pos("Bh4 Kg1", "Rd8 Ke8"), "h4d8"],
  [pos("Qd1 Kg1", "Pd5 Pe6 Kg8"), "d1d5"],
  [pos("Nf3 Kg1 Pg2", "Qe5 Pd6 Kg8"), "f3e5"],
  [pos("Nf3 Re1 Kg1", "Pe5 Nc6 Kg8"), "f3e5"],
  [pos("Bg2 Kg1", "Pc6 Pb7 Kg8"), "g2c6"],
  [pos("Pe4 Kg1", "Nd5 Pc6 Kg8"), "e4d5"],
  [pos("Rb1 Kg1", "Bb6 Pa7 Kg8"), "b1b6"],
  [pos("Nc3 Kg1", "Rd5 Pe6 Kg8"), "c3d5"],
];
export const TACTIC_POOL: Record<"fork" | "pin" | "skewer" | "discover", { fen: string; want: string[] }[]> = {
  fork: [
    { fen: pos("Nd5 Kg1", "Ke8 Ra8 Pa7 Pb7"), want: ["d5c7"] },
    { fen: pos("Pd4 Pe4 Kg1", "Nc6 Re6 Kg8"), want: ["d4d5"] },
    { fen: pos("Qd1 Kg1 Pf2 Pg2 Ph2", "Ke8 Bh4 Pf7"), want: ["d1a4"] },
    { fen: pos("Nd5 Kg1 Pg2", "Kg8 Qc6 Ph7 Pg7"), want: ["d5e7"] },
    { fen: pos("Pe4 Pf4 Kh1", "Bd6 Nf6 Kg8"), want: ["e4e5"] },
  ],
  pin: [
    { fen: pos("Ra1 Kf1", "Ke8 Qe5 Pa7"), want: ["a1e1"] },
    { fen: pos("Bf1 Kg1 Pa4", "Ke8 Qc6 Pa7 Pb7"), want: ["f1b5"] },
    { fen: pos("Rf1 Ke2 Pg2", "Kd8 Qd5 Pc7"), want: ["f1d1"] },
  ],
  skewer: [
    { fen: pos("Ra1 Kg1", "Ke5 Qe8"), want: ["a1e1"] },
    { fen: pos("Bd1 Kf1", "Kd5 Rg8"), want: ["d1b3"] },
    { fen: pos("Rh1 Kg2", "Kd4 Qa4"), want: ["h1h4"] },
  ],
  discover: [
    { fen: pos("Re1 Ne4 Kg1", "Ke8 Qa6"), want: ["e4c5"] },
    { fen: pos("Bb2 Nd4 Kg1", "Kh8 Qa5"), want: ["d4c6", "d4b3"] },
    { fen: pos("Re1 Ne5 Kh1", "Ke8 Qb6"), want: ["e5c4"] },
  ],
};
const TACTIC_SAY: Record<keyof typeof TACTIC_POOL, [string, string]> = {
  fork: ["Find the fork! Attack two pieces at once.", "Look for a square that attacks two pieces."],
  pin: ["Pin the queen to her king!", "Find the line with the queen and the king on it."],
  skewer: ["Find the skewer! Attack the king and win the piece behind him.", "Which line goes through the king and the piece behind him?"],
  discover: ["Open the curtain! Give check with a surprise attack, and attack the queen too.", "Move the piece in front, and let it attack the queen."],
};
const OPENING_POOL: Omit<StepOf<"quiz">, "t">[] = [
  { fen: START_FEN, say: "Which is the better first move?", options: ["Pawn to e4", "Pawn to h4"], answer: 0, why: "Pawns in the middle help your whole army." },
  { fen: START_FEN, say: "Where do knights like to go first?", options: ["To the edge", "Toward the middle"], answer: 1, why: "A knight near the middle can jump to more squares." },
  { fen: "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", say: "What is a good plan now?", options: ["Bring out a bishop", "Move the same knight again"], answer: 0, why: "Wake up a new piece on every turn." },
  { fen: "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4", say: "How do you keep your king safe here?", options: ["Castle", "Walk him to the middle"], answer: 0, why: "Castling hides the king behind his pawns." },
  { fen: START_FEN, say: "Should the queen run out on the first moves?", options: ["Yes, right away", "No, wait a little"], answer: 1, why: "Early queens get chased by small pieces." },
];
const CASTLE_POOL: [string, string][] = [
  [pos("Ke1 Rh1 Pf2 Pg2 Ph2", "Kg8", { castling: "K" }), "e1g1"],
  [pos("Ke1 Rh1 Pf2 Pg2 Ph2", "Re8 Kg8", { castling: "K" }), "e1g1"],
  [pos("Ke1 Rh1 Pg2 Ph2", "Rf8 Kg8", { castling: "K" }), "e1g1"],
  [pos("Ke1 Rh1 Bf1 Pf2 Pg2 Ph2", "Kg8", { castling: "K" }), "e1g1"],
  [pos("Ke1 Rh1 Be2 Pf2 Pg2 Ph2", "Re8 Kg8", { castling: "K" }), "e1g1"],
  [pos("Ke1 Ra1 Pa2 Pb2 Pc2", "Kg8", { castling: "Q" }), "e1c1"],
  [pos("Ke1 Ra1 Nb1 Pa2 Pb2 Pc2", "Kg8", { castling: "Q" }), "e1c1"],
];

const maybeFlip = (rng: Rng, fen: string) => (rng() < 0.5 ? mirrorFen(fen) : fen);

function make(skill: Skill, rng: Rng): Step {
  const yes = pick(rng, PRAISE);
  switch (skill) {
    case "board": {
      const sq = sqName(Math.floor(rng() * 64));
      return { t: "tap", fen: EMPTY, squares: [sq], say: `Tap the square ${sq}.`, why: yes };
    }
    case "rook":
    case "bishop":
    case "queen":
      return rng() < 0.5 ? takeOne(rng, skill === "rook" ? "r" : skill === "bishop" ? "b" : "q") : starHunt(rng, skill === "rook" ? "r" : skill === "bishop" ? "b" : "q");
    case "king":
      return tapMoves(rng, "k");
    case "knight":
      return rng() < 0.4 ? tapMoves(rng, "n") : rng() < 0.5 ? takeOne(rng, "n") : starHunt(rng, "n");
    case "pawn": {
      const f = 1 + Math.floor(rng() * 6);
      const row = pick(rng, [3, 4, 6]);
      const at = row * 8 + f;
      const s = blank();
      s.board[at] = "P";
      const side = pick(rng, [-1, 1]);
      s.board[at - 8 + side] = pick(rng, ["n", "b", "r"] as const);
      if (rng() < 0.6) s.board[at - 8] = "p";
      return { t: "tap", fen: toFen(s), movesOf: sqName(at), say: "Tap all the squares this pawn can go to.", why: `${yes} ${MOVE_TIP.p}` };
    }
    case "promote": {
      const f = 1 + Math.floor(rng() * 6);
      const s = blank();
      s.board[8 + f] = "P";
      if (rng() < 0.6) {
        s.board[f] = "r";
        s.board[f + pick(rng, [-1, 1])] = "n";
      }
      return { t: "move", fen: toFen(s), goal: "promote", say: "Turn this pawn into a queen!", why: `${yes} A brand new queen!`, nope: "Bring the pawn to the last row and pick the queen." };
    }
    case "setup": {
      const s = parseFen(START_FEN);
      const at = pick(rng, [56, 57, 58, 59, 60, 61, 62, 63]);
      const k = kindOf(s.board[at]!);
      s.board[at] = null;
      return { t: "tap", fen: toFen({ ...s, castling: "" }), squares: [sqName(at)], say: `The white ${NAME[k]} is missing. Tap the square where it starts.`, why: yes };
    }
    case "values": {
      const [a, b] = tryFor(() => {
        const x = pick(rng, ["p", "n", "b", "r", "q"] as Kind[]);
        const y = pick(rng, ["p", "n", "b", "r", "q"] as Kind[]);
        return VALUE[x] !== VALUE[y] ? [x, y] : null;
      }, ["q", "r"] as Kind[]);
      const cap = (k: Kind) => NAME[k][0].toUpperCase() + NAME[k].slice(1);
      return { t: "quiz", fen: pos(`${a.toUpperCase()}c4 ${b.toUpperCase()}f4`), options: [cap(a), cap(b)], answer: VALUE[a] > VALUE[b] ? 0 : 1, say: "Which piece is worth more points?", why: `${cap(a)} is ${VALUE[a]}, and ${NAME[b]} is ${VALUE[b]}.` };
    }
    case "free": {
      const fen = tryFor(() => {
        const k = pick(rng, ["q", "r", "b", "n"] as Kind[]);
        const { s, w } = scatter(rng, [k, "k"], ["n", "b", "r", "p", "p", "k"]);
        if (inCheck(s) || inCheck(s, "b")) return null;
        const step = { t: "move", goal: "free", say: "", why: "" } as StepOf<"move">;
        const takes = legalMoves(s).filter((m) => m.captured);
        const free = takes.filter((m) => solves(step, s, m));
        return takes.length >= 2 && free.length === 1 && free[0].from === w[0] ? toFen(s) : null;
      }, pos("Qd1 Kg1", "Nd5 Pe6 Ra4 Kg8"));
      return { t: "move", fen, goal: "free", say: "One black piece is free. Can you take it?", why: `${yes} Nobody was guarding it.`, nope: "Look for guards. Who could take you back?" };
    }
    case "safe":
      return { t: "move", fen: maybeFlip(rng, pick(rng, SAFE_POOL)), goal: "rescue", say: "One of your pieces is in danger! Keep everything safe.", why: `${yes} Safe and sound.`, nope: "Black can still win something there." };
    case "trade": {
      const [f, mv] = pick(rng, TRADE_POOL);
      const flip = rng() < 0.5;
      const fen = flip ? mirrorFen(f) : f;
      const m = flip ? mirrorMove(mv) : mv;
      const s = parseFen(fen);
      const move = findMove(s, m)!;
      const good = moveGain(s, move) > 0;
      const me = NAME[kindOf(move.piece)];
      const it = NAME[kindOf(move.captured!)];
      return {
        t: "quiz", fen, arrows: [m], options: ["Yes, take it", "No, don't"], answer: good ? 0 : 1, fact: { goodTake: [m, good] },
        say: `Your ${me} can take this ${it}. Is it a good idea?`,
        why: good ? `Yes! When you count the points, you win more than you lose.` : `The ${it} has a guard, and your ${me} is worth more.`,
      };
    }
    case "check": {
      const fen = tryFor(() => {
        const { s } = scatter(rng, [pick(rng, ["r", "b", "n", "q"] as Kind[]), "k"], ["k", "p", "p"]);
        if (inCheck(s) || inCheck(s, "b")) return null;
        const step = { t: "move", goal: "check", say: "", why: "" } as StepOf<"move">;
        const n = legalMoves(s).filter((m) => solves(step, s, m)).length;
        return n >= 1 && n <= 4 ? toFen(s) : null;
      }, pos("Ra1 Kg1", "Ke8"));
      return { t: "move", fen, goal: "check", say: "Give check to the black king, and keep your piece safe.", why: `${yes} Check!`, nope: "That is not a safe check. Which square looks at the king?" };
    }
    case "escape":
      return { t: "move", fen: maybeFlip(rng, pick(rng, ESCAPE_POOL)), goal: "escape", say: "Your king is in check! Get him out of danger.", why: `${yes} Run, block or take.`, nope: "The king is still in check." };
    case "mate":
      return { t: "move", fen: maybeFlip(rng, pick(rng, MATE_POOL)), goal: "mate", say: "Checkmate in one move! Can you find it?", why: `Checkmate! ${yes}`, nope: "The king can still get away." };
    case "status": {
      const fen = maybeFlip(rng, pick(rng, STATUS_POOL));
      const st = status(parseFen(fen));
      const answer = ["check", "checkmate", "stalemate"].indexOf(st);
      return {
        t: "quiz", fen, options: ["Only check", "Checkmate", "Stalemate"], answer, fact: { status: st }, say: "It is black's turn. What is this?",
        why: ["Check, but black still has a way out.", "In check, and no way out. Checkmate!", "Not in check, but no move at all. Stalemate is a draw."][answer],
      };
    }
    case "castle": {
      const [fen, m] = pick(rng, CASTLE_POOL);
      const ok = !!findMove(parseFen(fen), m);
      return { t: "quiz", fen, arrows: [m], options: ["Yes", "No"], answer: ok ? 0 : 1, fact: { legal: [m, ok] }, say: "Can this king castle right now?", why: ok ? "Yes! The way is empty and safe." : "No. The way must be empty, and the king may not be in check or pass through danger." };
    }
    case "passant": {
      const f = 1 + Math.floor(rng() * 6);
      const d = pick(rng, [-1, 1]);
      const s = blank();
      s.board[24 + f] = "P";
      s.board[24 + f + d] = "p";
      s.ep = 16 + f + d;
      return { t: "move", fen: toFen(s), want: [sqName(24 + f) + sqName(16 + f + d)], say: "The black pawn just jumped two steps, right past yours. Catch it!", why: `${yes} En passant!`, nope: "Take it slanted, as if it had moved only one step." };
    }
    case "fork":
    case "pin":
    case "skewer":
    case "discover": {
      const x = pick(rng, TACTIC_POOL[skill]);
      const flip = rng() < 0.5;
      const [say, nope] = TACTIC_SAY[skill];
      return { t: "move", fen: flip ? mirrorFen(x.fen) : x.fen, want: flip ? x.want.map(mirrorMove) : x.want, say, why: `${yes} That wins a piece.`, nope };
    }
    case "opening":
      return { t: "quiz", ...pick(rng, OPENING_POOL) };
    case "think":
      return rng() < 0.5
        ? { t: "move", fen: maybeFlip(rng, pos("Kg1 Pf2 Pg2 Ph2 Nb5", "Re8 Kg8 Pf7 Pg7 Ph7")), goal: "nomate", say: "What does black want to do? Stop it!", why: `${yes} You saw the danger.`, nope: "Black can still checkmate you." }
        : { t: "move", fen: maybeFlip(rng, pos("Qe2 Kg1 Pf2 Pg2 Ph2", "Kg8 Pf7 Pg7 Ph7 Rb2")), goal: "mate", say: "You could take the rook. Is there something even better?", why: `${yes} Always look at your checks.`, nope: "Look at your checks first." };
  }
}

/** One question for a skill. */
export const drill = (skill: Skill, rng: Rng = Math.random): Step => ({ ...make(skill, rng), skill });

/** A practice set: every skill in turn, in mixed order, avoiding the same question twice. */
export function practiceSet(skills: readonly Skill[], count: number, rng: Rng = Math.random): Step[] {
  const order: Skill[] = [];
  while (order.length < count) order.push(...shuffled(rng, skills));
  const seen = new Set<string>();
  return order.slice(0, count).map((k) => {
    let d = drill(k, rng);
    for (let i = 0; i < 8 && seen.has(d.fen! + d.say); i++) d = drill(k, rng);
    seen.add(d.fen! + d.say);
    return d;
  });
}
