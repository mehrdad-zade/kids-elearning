import { describe, expect, it } from "vitest";
import { applyMove, chooseMove, findMove, legalMoves, parseFen, play, START_FEN, status, toFen, uci, pawnRaceResult, type State } from "./engine";
import { blunderCheck, captureGain, hintMove, sayable, threats } from "./coach";
import { sqIndex } from "./engine";
import { seededRng } from "../mathGen";

const perft = (s: State, d: number): number => (d === 0 ? 1 : legalMoves(s).reduce((n, m) => n + perft(applyMove(s, m), d - 1), 0));

describe("chess rules", () => {
  // Known move counts from the chess programming community; they cover castling, en passant, pins and promotion.
  it.each([
    [START_FEN, [20, 400, 8902]],
    ["r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", [48, 2039, 97862]],
    ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238]],
    ["r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", [6, 264, 9467]],
    ["rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", [44, 1486, 62379]],
  ])("counts moves in %s", (fen, counts) => {
    counts.forEach((n, i) => expect(perft(parseFen(fen), i + 1)).toBe(n));
  }, 30000);
  it("round-trips FEN", () => {
    for (const f of [START_FEN, "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 b - - 3 9"]) expect(toFen(parseFen(f))).toBe(f);
  });
  it("knows how games end", () => {
    expect(status(play(parseFen(START_FEN), "f2f3", "e7e5", "g2g4", "d8h4"))).toBe("checkmate");
    expect(status(parseFen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))).toBe("stalemate");
    expect(status(parseFen("7k/8/6K1/8/8/8/8/6N1 b - - 0 1"))).toBe("material");
    let s = parseFen(START_FEN);
    const hist = [s];
    for (const m of ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"]) hist.push((s = play(s, m)));
    expect(status(s, hist)).toBe("repetition");
  });
  it("runs the pawn race", () => {
    expect(pawnRaceResult(parseFen("8/P7/8/8/8/8/p7/8 w - - 0 1"))).toBeNull();
    expect(pawnRaceResult(play(parseFen("8/P7/8/8/8/8/p7/8 w - - 0 1"), "a7a8q"))).toBe("w");
  });
});

describe("computer player and coach", () => {
  it("every level plays full legal games", () => {
    for (const lv of [1, 2, 3] as const) {
      const rng = seededRng(lv);
      let s = parseFen(START_FEN);
      for (let i = 0; i < 40; i++) {
        const m = chooseMove(s, lv, rng);
        if (!m) break;
        expect(findMove(s, uci(m))).toBeTruthy();
        s = applyMove(s, m);
      }
    }
  }, 60000);
  it("the strong level finds mate in one", () => {
    expect(uci(chooseMove(parseFen("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1"), 4)!)).toBe("a1a8");
  });
  it("counts trades", () => {
    // the pawn on d5 is guarded by a pawn: a rook should not take it, but a knight may be taken by a pawn
    expect(captureGain(parseFen("4k3/8/2p5/3p4/8/8/8/3RK3 w - - 0 1"), sqIndex("d5"))).toBe(0);
    expect(threats(parseFen("4k3/8/2p5/3N4/8/8/8/4K3 w - - 0 1"), "w").map((t) => t.target)).toEqual([sqIndex("d5")]);
  });
  it("warns about giving away the queen, not about normal moves", () => {
    const s = play(parseFen(START_FEN), "e2e4", "e7e5", "d1h5", "b8c6");
    expect(blunderCheck(s, findMove(s, "h5h7")!)?.text).toContain("rook can take your queen");
    expect(blunderCheck(s, findMove(s, "f1c4")!)).toBeNull();
    const t = parseFen(START_FEN);
    for (const m of legalMoves(t)) expect(blunderCheck(t, m), uci(m)).toBeNull();
  });
  it("gives a hint and speaks squares clearly", () => {
    expect(uci(hintMove(parseFen("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1"))!)).toBe("a1a8");
    expect(sayable("Go to a4! 🎉")).toMatch(/^Go to A 4!/);
  });
});
