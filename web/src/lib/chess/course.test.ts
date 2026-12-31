import { describe, expect, it } from "vitest";
import { applyMove, chooseMove, findMove, inCheck, legalMoves, parseFen, scoreMoves, sqIndex, status, toFen, uci, other, type State } from "./engine";
import { hintMove, moveGain } from "./coach";
import { LESSONS, lessonFor } from "./lessons";
import { MATE_POOL, STATUS_POOL, TACTIC_POOL, drill, practiceSet } from "./drills";
import { SKILLS, mirrorFen, mirrorMove, solution, solves, starPar, stepStates, tapTargets, type Skill, type Step } from "./steps";
import { applyChess, autoLevel, emptyProgress, lessonOpen, nextLesson, reviewSkills } from "./progress";
import { seededRng } from "../mathGen";

/** Everything a step promises must be possible on the board. */
function checkStep(st: Step, s: State, where: string) {
  const squares = [...(st.arrows ?? []), ...(st.danger ?? [])].flatMap((a) => [a.slice(0, 2), a.slice(2, 4)]).concat(st.marks ?? []);
  for (const q of squares) expect(q, where).toMatch(/^[a-h][1-8]$/);
  // the side that just moved may not be in check
  expect(inCheck(s, other(s.turn)), `${where}: impossible position`).toBe(false);
  if (st.t === "move") {
    const m = solution(st, s);
    expect(m, `${where}: no solution`).toBeTruthy();
    expect(solves(st, s, m!)).toBe(true);
    for (const w of st.want ?? []) expect(findMove(s, w), `${where}: ${w} is illegal`).toBeTruthy();
    // when the child must find it alone, wrong moves must exist too, except when escaping check
    if (st.goal && st.goal !== "escape" && st.goal !== "promote") expect(legalMoves(s).some((x) => !solves(st, s, x)), `${where}: anything works`).toBe(true);
  }
  if (st.t === "tap") {
    const t = tapTargets(st, s);
    expect(t.length, where).toBeGreaterThan(0);
  }
  if (st.t === "stars") {
    expect(starPar(s, sqIndex(st.piece), st.stars.map(sqIndex)), `${where}: stars cannot be reached`).toBeTruthy();
    for (const q of st.stars) expect(s.board[sqIndex(q)], where).toBeNull();
  }
  if (st.t === "tell" && st.dots) expect(legalMoves(s, sqIndex(st.dots)).length, where).toBeGreaterThan(0);
  if (st.t === "quiz") {
    expect(st.options[st.answer], where).toBeTruthy();
    const f = st.fact;
    if (f?.legal) expect(!!findMove(s, f.legal[0]), where).toBe(f.legal[1]);
    if (f?.status) expect(status(s), where).toBe(f.status);
    if (f?.goodTake) expect(moveGain(s, findMove(s, f.goodTake[0])!) > 0, where).toBe(f.goodTake[1]);
  }
}

describe("chess lessons", () => {
  it("ids are unique and every skill has a lesson", () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const k of Object.keys(SKILLS) as Skill[]) expect(lessonFor(k), k).toBeTruthy();
  });
  it("practice only asks about skills taught before it", () => {
    LESSONS.forEach((l, i) => {
      if (l.kind === "practice") for (const k of l.skills) expect(LESSONS.indexOf(lessonFor(k)), `${l.id}: ${k}`).toBeLessThan(i);
    });
  });
  it.each(LESSONS.filter((l) => l.kind === "lesson").map((l) => [l.id, l] as const))("%s can be played to the end", (id, l) => {
    if (l.kind !== "lesson") return;
    const states = stepStates(l.steps);
    l.steps.forEach((st, i) => {
      checkStep(st, states[i], `${id} step ${i + 1}`);
      // after a step with several answers the next one needs its own board
      const nx = l.steps[i + 1];
      if (st.t === "move" && nx && !nx.fen) expect((st.want?.length ?? 9) === 1, `${id} step ${i + 2} needs a position`).toBe(true);
    });
  });
  it("lines that win a piece or give mate really do", () => {
    const mates = LESSONS.flatMap((l) => (l.kind === "lesson" ? l.steps.map((st, i) => [l, st, i] as const) : [])).filter(([, st]) => "why" in st && st.t === "move" && st.why.startsWith("Checkmate"));
    expect(mates.length).toBeGreaterThan(6);
    for (const [l, st, i] of mates) {
      if (l.kind !== "lesson" || st.t !== "move") continue;
      const s = stepStates(l.steps)[i];
      for (const w of st.want ?? [uci(solution(st, s)!)]) expect(status(applyMove(s, findMove(s, w)!)), `${l.id} ${i + 1} ${w}`).toBe("checkmate");
    }
  });
});

describe("chess practice", () => {
  it.each(Object.keys(SKILLS) as Skill[])("%s questions are always solvable", (k) => {
    const rng = seededRng(5);
    for (let i = 0; i < 60; i++) {
      const d = drill(k, rng);
      checkStep(d, stepStates([d])[0], `${k} ${d.fen}`);
    }
  }, 30000);
  it("mirrored positions keep their answers", () => {
    for (const f of [...MATE_POOL, ...STATUS_POOL]) expect(status(parseFen(mirrorFen(f)))).toBe(status(parseFen(f)));
    expect(mirrorFen(mirrorFen(MATE_POOL[0]))).toBe(MATE_POOL[0]);
  });
  it("every tactic is the best move and wins material", () => {
    for (const [k, list] of Object.entries(TACTIC_POOL))
      for (const x of list)
        for (const [fen, want] of [[x.fen, x.want], [mirrorFen(x.fen), x.want.map(mirrorMove)]] as const) {
          const scored = scoreMoves(parseFen(fen), 4, 1500000);
          const ok = scored.filter((m) => want.includes(uci(m.move)));
          const others = scored.filter((m) => !want.includes(uci(m.move)));
          expect(ok.length).toBe(want.length);
          const worst = ok.at(-1)!.score;
          expect(worst, `${k} ${fen}: ${uci(scored[0].move)} ${scored[0].score} vs ${worst}`).toBeGreaterThan(others[0].score + 100);
        }
  }, 60000);
  it("a set covers all its skills", () => {
    const set = practiceSet(["board", "rook", "bishop"], 6, seededRng(1));
    expect(set.length).toBe(6);
    expect(new Set(set.map((s) => s.skill)).size).toBe(3);
  });
  it("the hint wins both finish-the-game lessons", () => {
    for (const id of ["ladder", "queenmate"]) {
      const l = LESSONS.find((x) => x.id === id)!;
      const st = l.kind === "lesson" ? l.steps.find((x) => x.t === "play")! : null;
      let s = parseFen(st!.fen!);
      const hist = [s];
      const rng = seededRng(2);
      for (let i = 0; i < 40 && !["checkmate", "stalemate"].includes(status(s)); i++) {
        s = applyMove(s, hintMove(s, hist)!);
        hist.push(s);
        const r = chooseMove(s, 3, rng, hist);
        if (!r) break;
        s = applyMove(s, r);
        hist.push(s);
      }
      expect(status(s), `${id} ${toFen(s)} after ${hist.length}`).toBe("checkmate");
    }
  }, 60000);
});

describe("chess progress", () => {
  it("continues where the child left off", () => {
    let p = emptyProgress();
    expect(nextLesson(p)).toBe("board");
    p = applyChess(p, { type: "step", lesson: "bishop", step: 3 });
    expect(nextLesson(p)).toBe("bishop");
    expect(p.lessons.bishop.step).toBe(3);
    p = applyChess(p, { type: "finish", lesson: "bishop", stars: 2 });
    expect(nextLesson(p)).toBe("p-sliders");
    p = applyChess(p, { type: "finish", lesson: "bishop", stars: 1 });
    expect(p.lessons.bishop).toEqual({ step: 0, done: true, stars: 2, plays: 2 });
    for (const l of LESSONS) p = applyChess(p, { type: "finish", lesson: l.id, stars: 3 });
    expect(nextLesson(p)).toBeNull();
  });
  it("lets a parent choose the starting lesson", () => {
    let p = applyChess(emptyProgress(), { type: "startAt", lesson: "values" });
    expect(nextLesson(p)).toBe("values");
    expect(lessonOpen(p, "values", true)).toBe(true);
    expect(lessonOpen(p, "free", true)).toBe(false);
    p = applyChess(p, { type: "startAt", lesson: "rook" });
    expect(nextLesson(p)).toBe("rook");
    expect(p.lessons.queen).toBeUndefined();
    expect(applyChess(p, { type: "reset" })).toEqual(emptyProgress());
  });
  it("reviews weak skills first", () => {
    let p = applyChess(emptyProgress(), { type: "startAt", lesson: "queen" });
    for (const ok of [true, true]) p = applyChess(p, { type: "answer", skill: "rook", ok }, 1000);
    p = applyChess(p, { type: "answer", skill: "bishop", ok: false }, 1000);
    p = applyChess(p, { type: "answer", skill: "board", ok: true }, 1000);
    expect(reviewSkills(p, 1, 2000)).toEqual(["bishop"]);
  });
  it("adjusts the level", () => {
    const g = (level: 1 | 2, result: "win" | "loss") => ({ level, result, moves: 20, at: 0 });
    expect(autoLevel([])).toBe(1);
    expect(autoLevel([g(1, "win")])).toBe(1);
    expect(autoLevel([g(1, "win"), g(1, "win")])).toBe(2);
    expect(autoLevel([g(2, "loss"), g(2, "loss")])).toBe(1);
  });
});
