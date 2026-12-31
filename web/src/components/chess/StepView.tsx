import { useEffect, useMemo, useRef, useState } from "react";
import { applyMove, findMove, inCheck, kindOf, kingSquare, legalMoves, sqIndex, sqName, uci, type Kind, type Move, type State } from "../../lib/chess/engine";
import { keepTurn, solution, solves, starPath, tapTargets, type Step } from "../../lib/chess/steps";
import { sfx } from "../../lib/sounds";
import Board, { type Mark } from "./Board";
import PlayGame from "./PlayGame";
import { Bubble, type ChessEnv } from "./shared";
import type { SavedGame } from "../../lib/chess/progress";

const HOW: Record<Kind, string> = {
  p: "Pawns walk straight ahead, but take slanted.",
  n: "A knight jumps in an L. Two squares straight, then one to the side.",
  b: "A bishop slides slanted, and it cannot jump.",
  r: "A rook slides straight, and it cannot jump.",
  q: "A queen slides straight or slanted, and she cannot jump.",
  k: "The king takes one step, and never into danger.",
};
const TRY_AGAIN = ["Not quite. Try again!", "Almost! Have another look.", "Good try. Look once more."];

interface Props {
  step: Step;
  start: State;
  env: ChessEnv;
  /** Practice: go on by itself after a right answer. */
  auto?: boolean;
  /** For a real game inside a lesson. */
  game?: { saved: SavedGame | null; onSave: (g: SavedGame | null) => void; onEnd: (result: "win" | "loss" | "draw", moves: number) => void };
  onDone: (firstTry: boolean) => void;
}

/** One step of a lesson: Olive says something, and the child does it on the board. */
export default function StepView({ step, start, env, auto, game, onDone }: Props) {
  const { cfg, talk } = env;
  const [state, setState] = useState(start);
  const [last, setLast] = useState<Move | null>(null);
  const [misses, setMisses] = useState(0);
  const [hint, setHint] = useState(false);
  const [solved, setSolved] = useState(false);
  const [ready, setReady] = useState(step.t === "tell"); // the Next button may show
  const [note, setNote] = useState("");
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number[]>([]); // wrong quiz answers, or the last wrong square
  const [stars, setStars] = useState<number[]>(() => (step.t === "stars" ? step.stars.map(sqIndex) : []));
  const [runner, setRunner] = useState(() => (step.t === "stars" ? sqIndex(step.piece) : -1));
  const alive = useRef(true);
  const timers = useRef<number[]>([]);
  const finished = useRef(false);
  const say = step.say.replaceAll("{name}", env.name);

  useEffect(() => {
    alive.current = true;
    if (step.t !== "play") talk(say);
    return () => {
      alive.current = false;
      timers.current.forEach(clearTimeout);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(() => alive.current && fn(), ms));

  const helped = hint || misses >= cfg.hintAfter;
  const next = () => {
    if (finished.current) return;
    finished.current = true;
    onDone(misses === 0 && !hint);
  };
  const win = (why: string, wait = 0) => {
    setSolved(true);
    setNote(why);
    setWrong([]);
    sfx.ding();
    const spoken = talk(why);
    later(wait, () => setReady(true));
    if (auto) Promise.all([spoken, new Promise((r) => setTimeout(r, wait + 1500))]).then(() => alive.current && next());
  };
  const miss = (text: string) => {
    sfx.bonk();
    setMisses((n) => n + 1);
    setNote(text);
    talk(text);
  };
  const again = () => TRY_AGAIN[misses % TRY_AGAIN.length];

  const targets = useMemo(() => (step.t === "tap" ? tapTargets(step, start) : []), []); // eslint-disable-line react-hooks/exhaustive-deps

  const onMove = (m: Move) => {
    if (solved) return;
    if (step.t === "stars") {
      sfx.snap();
      setLast(m);
      setState((s) => keepTurn(applyMove(s, m), s.turn));
      setRunner(m.to);
      setHint(false);
      const left = stars.filter((q) => q !== m.to);
      if (left.length < stars.length) sfx.word();
      setStars(left);
      if (!left.length) win(step.why);
      return;
    }
    if (step.t !== "move") return;
    if (!solves(step, state, m)) return miss(step.nope ?? again());
    sfx.snap();
    const after = applyMove(state, m);
    setLast(m);
    setState(after);
    win(step.why, step.reply ? 1500 : 0);
    if (step.reply)
      later(1000, () => {
        const r = findMove(after, step.reply!)!;
        sfx.snap();
        setLast(r);
        setState(applyMove(after, r));
      });
  };
  const onIllegal = (from: number) => {
    const p = state.board[from]!;
    miss(inCheck(state) ? "Your king is still in check. Help him first!" : HOW[kindOf(p)]);
  };
  const onTap = (sq: number) => {
    if (step.t !== "tap" || solved || found.includes(sq)) return;
    if (step.movesOf && sq === sqIndex(step.movesOf)) return; // tapping the piece itself is natural, not a mistake
    if (!targets.includes(sq)) {
      setWrong([sq]);
      return miss(step.movesOf ? HOW[kindOf(start.board[sqIndex(step.movesOf)]!)] : targets.length === 1 && !step.marks ? `That is ${sqName(sq)}. ${again()}` : again());
    }
    const all = [...found, sq];
    setFound(all);
    setWrong([]);
    if (all.length === targets.length) win(step.why);
    else sfx.tick();
  };
  const answer = (i: number) => {
    if (step.t !== "quiz" || solved || wrong.includes(i)) return;
    if (i === step.answer) return win(step.why);
    setWrong((w) => [...w, i]);
    miss(again());
  };

  if (step.t === "play")
    return (
      <PlayGame
        mode={step.mode}
        startFen={step.fen!}
        level={1}
        color="w"
        env={env}
        intro={say}
        resume={step.mode === "game" ? game?.saved : null}
        onSave={step.mode === "game" ? game?.onSave : undefined}
        onEnd={step.mode === "game" ? game?.onEnd : undefined}
        lesson={{ why: step.why, onNext: () => onDone(true) }}
      />
    );

  const sol = step.t === "move" && !solved ? solution(step, state) : undefined;
  const path = step.t === "stars" && !solved && hint ? starPath(state, runner, stars) : null;
  const arrows = solved ? [] : [...(step.arrows ?? [])];
  if (step.t === "move" && sol && (step.show || helped)) arrows.push(uci(sol));
  if (path) arrows.push(uci(path[0]));

  const marks: Record<number, Mark> = {};
  for (const q of step.marks ?? []) marks[sqIndex(q)] = "focus";
  if (step.t === "tap") {
    if (step.movesOf) marks[sqIndex(step.movesOf)] = "focus";
    if (helped && !solved) for (const q of targets) marks[q] = "focus";
    for (const q of wrong) marks[q] = "bad";
    for (const q of found) marks[q] = "good";
  }
  const canMove = !solved && (step.t === "move" || step.t === "stars");
  const dots = step.t === "tell" && step.dots ? legalMoves(state, sqIndex(step.dots)).map((m) => m.to) : undefined;

  return (
    <div className="chess-play">
      <div className="play-board">
        <Board
          state={state}
          flip={start.turn === "b" && step.t === "move"}
          theme={env.theme}
          // square names cannot be learned without the letters and numbers
          coordinates={cfg.coordinates || step.skill === "board" || (step.t === "tap" && !step.movesOf)}
          showMoves={cfg.showMoves}
          movesFrom={canMove ? (sq) => (step.t === "stars" && sq !== runner ? [] : legalMoves(state, sq)) : undefined}
          onMove={canMove ? onMove : undefined}
          onIllegal={(from) => (step.t === "stars" && from !== runner ? undefined : onIllegal(from))}
          onTap={step.t === "tap" && !solved ? onTap : undefined}
          lastMove={last}
          arrows={arrows}
          danger={solved ? [] : step.danger}
          marks={marks}
          dots={dots}
          stars={stars}
          checkSquare={inCheck(state) ? kingSquare(state, state.turn) : undefined}
        />
      </div>
      <div className="play-side">
        <Bubble text={say} note={note} tone={solved ? "good" : "bad"} onRepeat={() => talk(solved && note ? note : say)} />
        {step.t === "quiz" && (
          <div className="quiz">
            {step.options.map((o, i) => (
              <button key={o} className={`big-btn ${solved && i === step.answer ? "right" : ""} ${wrong.includes(i) ? "no" : ""} ${helped && !solved && i === step.answer ? "tip-on" : ""}`} disabled={solved && i !== step.answer} onClick={() => answer(i)}>
                {o}
              </button>
            ))}
          </div>
        )}
        {step.t === "tap" && targets.length > 1 && <p className="count">{found.length} / {targets.length} found</p>}
        {step.t === "stars" && <p className="count">{stars.length ? `⭐ ${stars.length} to go` : "All stars caught!"}</p>}
        <div className="row center wrap">
          {!ready && !solved && <button className="big-btn" onClick={() => setHint(true)}>💡 Hint</button>}
          {ready && !auto && <button className="big-btn play next" autoFocus onClick={next}>➡ Next</button>}
          {ready && auto && <button className="big-btn" onClick={next}>➡ Next</button>}
        </div>
      </div>
    </div>
  );
}
