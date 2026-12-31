// Turns engine knowledge into short sentences a child can use.
import {
  applyMove, attackers, colorOf, evaluate, inCheck, kindOf, legalMoves, other, scoreMoves, sqName, status, uci,
  MATE, NAME, VALUE, type Color, type Kind, type Move, type State,
} from "./engine";

/** Text for the voice: square names are spelled out so "a4" is not read as "a four". */
export const sayable = (t: string) => t.replace(/\b([a-h])([1-8])\b/g, (_, f, r) => `${f.toUpperCase()} ${r}`).replace(/[^\p{L}\p{N}\s.,!?'’:;()-]/gu, " ");

const worth = (k: Kind) => (k === "k" ? 100 : VALUE[k]);

/** Points the side to move wins by capturing on `sq` when both sides take back sensibly. 0 if it should not take. */
export function captureGain(s: State, sq: number): number {
  const takes = legalMoves(s).filter((m) => m.to === sq && m.captured && (!m.promo || m.promo === "q"));
  if (!takes.length) return 0;
  const m = takes.reduce((a, b) => (worth(kindOf(b.piece)) < worth(kindOf(a.piece)) ? b : a));
  return Math.max(0, VALUE[kindOf(m.captured!)] - captureGain(applyMove(s, m), sq));
}
/** Points won by this exact capture, after the best reply on that square. May be negative. */
export const moveGain = (s: State, m: Move) => (m.captured ? VALUE[kindOf(m.captured)] : 0) - captureGain(applyMove(s, m), m.to);

const asIfTurn = (s: State, c: Color): State => (s.turn === c ? s : { ...s, turn: c, ep: -1 });

export interface Threat {
  target: number;
  by: number;
  loss: number;
}
/** Pieces of `side` the other side could win right now, most valuable first. */
export function threats(s: State, side: Color): Threat[] {
  const foe = asIfTurn(s, other(side));
  const out: Threat[] = [];
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p || colorOf(p) !== side || kindOf(p) === "k") continue;
    const loss = captureGain(foe, i);
    if (loss <= 0) continue;
    const by = legalMoves(foe).filter((m) => m.to === i).sort((a, b) => worth(kindOf(a.piece)) - worth(kindOf(b.piece)))[0];
    out.push({ target: i, by: by.from, loss });
  }
  return out.sort((a, b) => b.loss - a.loss);
}

/** Enemy pieces attacked at once by the piece on `sq` that are worth attacking. */
export function forkTargets(s: State, sq: number): number[] {
  const p = s.board[sq];
  if (!p) return [];
  const me = colorOf(p);
  const mine = worth(kindOf(p));
  return s.board.flatMap((x, i) => {
    if (!x || colorOf(x) === me || kindOf(x) === "p") return [];
    if (!attackers(s.board, i, me).includes(sq)) return [];
    const guarded = attackers(s.board, i, other(me)).length > 0;
    return kindOf(x) === "k" || worth(kindOf(x)) > mine || !guarded ? [i] : [];
  });
}

/** Why a move is good, in one or two short sentences. */
export function explainMove(s: State, m: Move): string {
  const next = applyMove(s, m);
  const me = NAME[kindOf(m.piece)];
  const to = sqName(m.to);
  if (status(next) === "checkmate") return `The ${me} goes to ${to}, and that is checkmate!`;
  if (m.flag === "castle") return "Castle! Your king hides in the corner, and your rook comes out to play.";
  if (m.promo) return `Your pawn reaches the end and turns into a ${NAME[m.promo]}!`;
  const forks = forkTargets(next, m.to);
  const safe = captureGain(next, m.to) === 0;
  if (forks.length > 1 && safe) return `The ${me} attacks the ${NAME[kindOf(next.board[forks[0]]!)]} and the ${NAME[kindOf(next.board[forks[1]]!)]} at the same time. That is a fork!`;
  if (m.captured) {
    const it = NAME[kindOf(m.captured)];
    const gain = moveGain(s, m);
    if (gain >= VALUE[kindOf(m.captured)]) return `The ${it} on ${to} is free. Nobody can take back!`;
    if (gain > 0) return `Take the ${it}. It is worth more than what you might lose.`;
    return `Your ${me} can take the ${it}. That is a fair trade.`;
  }
  const inDanger = threats(s, s.turn).find((t) => t.target === m.from);
  if (inCheck(s)) return `Your king is in check. The ${me} helps your king.`;
  if (inDanger && safe) return `Your ${me} is in danger. ${to} is a safe place for it.`;
  if (inCheck(next)) return `The ${me} gives check, so the other king has to run.`;
  const saved = threats(s, s.turn)[0];
  if (saved && !threats(next, s.turn).some((t) => t.target === saved.target)) return `This keeps your ${NAME[kindOf(s.board[saved.target]!)]} safe.`;
  const home = s.turn === "w" ? 7 : 0;
  if ("nb".includes(kindOf(m.piece)) && m.from >> 3 === home) return `Wake up your ${me}! Bring it out so it can help.`;
  if (kindOf(m.piece) === "p" && ["d4", "e4", "d5", "e5"].includes(to)) return "A pawn in the middle takes space and opens the way for your pieces.";
  const attack = threats(next, other(s.turn)).find((t) => t.by === m.to);
  if (attack) return `Now your ${me} attacks the ${NAME[kindOf(next.board[attack.target]!)]}.`;
  if (kindOf(m.piece) === "p") return "Step forward and take more space.";
  if (kindOf(m.piece) === "k") return "Your king is in a better place there.";
  return `Your ${me} can do more from ${to}.`;
}

/** What the computer says about its own move. */
export function describeReply(before: State, m: Move): string {
  const next = applyMove(before, m);
  const st = status(next);
  if (st === "checkmate") return "Checkmate!";
  const bits: string[] = [];
  if (m.flag === "castle") bits.push("I castle.");
  else if (m.captured) bits.push(`I take your ${NAME[kindOf(m.captured)]}.`);
  else if (m.promo) bits.push(`My pawn becomes a ${NAME[m.promo]}!`);
  else bits.push(`My ${NAME[kindOf(m.piece)]} goes to ${sqName(m.to)}.`);
  if (st === "check") bits.push("Check! Save your king.");
  return bits.join(" ");
}

export interface Warning {
  text: string;
  reply: Move;
}
/**
 * Looks at a move the child wants to play. Returns a warning when it loses at least
 * `minLoss` points more than the best move does, together with the reply that punishes it.
 */
export function blunderCheck(s: State, m: Move, minLoss = 2): Warning | null {
  const next = applyMove(s, m);
  const replies = scoreMoves(next, 2, 25000);
  if (!replies.length) return null;
  const bad = replies[0];
  const nowScore = -bad.score;
  if (bad.score > MATE - 100) {
    const rest = scoreMoves(s, 2, 25000).filter((x) => uci(x.move) !== uci(m));
    if (rest.length && status(applyMove(next, bad.move)) === "checkmate" && rest[0].score > -MATE + 100)
      return { text: `Wait! If you do that, the ${NAME[kindOf(bad.move.piece)]} can come to ${sqName(bad.move.to)} and checkmate you.`, reply: bad.move };
    return null;
  }
  if (!bad.move.captured) return null;
  const best = scoreMoves(s, 2, 25000)[0].score;
  if (best - nowScore < minLoss * 100 - 20) return null;
  // Only warn about something the child can see: the piece really is lost on that square.
  if (moveGain(next, bad.move) < Math.min(minLoss, 2)) return null;
  return { text: `Wait! If you do that, the ${NAME[kindOf(bad.move.piece)]} can take your ${NAME[kindOf(bad.move.captured)]}.`, reply: bad.move };
}

/** Best move for a hint. */
export function hintMove(s: State, history: State[] = []): Move | null {
  const scored = scoreMoves(s, 3);
  if (!scored.length) return null;
  const seen = new Set(history.map((h) => h.board.join()));
  // Do not walk in circles when several moves are about as good.
  const fresh = scored.find((x) => x.score > scored[0].score - 60 && !seen.has(applyMove(s, x.move).board.join()));
  return (fresh ?? scored[0]).move;
}

export const materialLead = (s: State, side: Color) => s.board.reduce((n, p) => n + (p ? (colorOf(p) === side ? 1 : -1) * VALUE[kindOf(p)] : 0), 0);
export const evalFor = (s: State, side: Color) => (s.turn === side ? 1 : -1) * evaluate(s);
