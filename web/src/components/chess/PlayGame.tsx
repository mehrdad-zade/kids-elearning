import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyMove, chooseMove, colorOf, findMove, kindOf, kingSquare, legalMoves, mk, NAME, parseFen, pawnRaceMove, pawnRaceResult, sqName, status, uci,
  type Color, type Kind, type Level, type Move, type Piece, type State,
} from "../../lib/chess/engine";
import { blunderCheck, describeReply, explainMove, hintMove, materialLead, moveGain, threats, type Warning } from "../../lib/chess/coach";
import type { SavedGame } from "../../lib/chess/progress";
import { sfx } from "../../lib/sounds";
import Board, { PieceIcon } from "./Board";
import Confetti from "../Confetti";
import { Bubble, OPPONENTS, type ChessEnv } from "./shared";

type Result = "win" | "loss" | "draw";
interface Props {
  /** "pawns": first pawn across wins. "mate": checkmate the lonely king. "game": real chess. */
  mode: "pawns" | "mate" | "game";
  startFen: string;
  level: Level;
  color: Color;
  env: ChessEnv;
  intro: string;
  resume?: SavedGame | null;
  onSave?: (g: SavedGame | null) => void;
  onEnd?: (result: Result, moves: number) => void;
  /** Inside a lesson: the game is one step, and Next goes on. */
  lesson?: { why: string; onNext: () => void };
  onExit?: () => void;
  onAgain?: () => void;
}

const DRAWS: Record<string, string> = {
  stalemate: "Stalemate! The king is not in check, but he cannot move. It is a draw.",
  material: "Nobody has enough pieces left to checkmate. It is a draw.",
  fifty: "Fifty moves without taking anything. It is a draw.",
  repetition: "The same position came back three times. It is a draw.",
};
const NICE = ["Good move!", "Nice!", "I like that.", "Well done!"];

/** Rebuild all positions from the saved move list. Stops at anything that does not fit. */
function replay(fen: string, moves: string[]) {
  const states = [parseFen(fen)];
  const played: Move[] = [];
  for (const t of moves) {
    const m = findMove(states.at(-1)!, t);
    if (!m) break;
    played.push(m);
    states.push(applyMove(states.at(-1)!, m));
  }
  return { states, played };
}

export default function PlayGame({ mode, startFen, level, color, env, intro, resume, onSave, onEnd, lesson, onExit, onAgain }: Props) {
  const { cfg, talk } = env;
  const [game, setGame] = useState(() => replay(startFen, resume?.moves ?? []));
  const [text, setText] = useState(resume?.moves.length ? "Here is your game. Let's go on!" : intro);
  const [note, setNote] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [warn, setWarn] = useState<{ move: Move; w: Warning } | null>(null);
  const [danger, setDanger] = useState<string[]>([]);
  const [round, setRound] = useState(0);
  const reported = useRef(false);

  const s = game.states.at(-1)!;
  const last = game.played.at(-1) ?? null;
  const foe = OPPONENTS[level];
  const face = mode === "game" ? foe.icon : "🦉";

  const st = useMemo(() => (mode === "pawns" ? "playing" : status(s, game.states)), [game, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const result: Result | null = useMemo(() => {
    if (mode === "pawns") {
      const r = pawnRaceResult(s);
      return r === null ? null : r === "draw" ? "draw" : r === color ? "win" : "loss";
    }
    if (st === "playing" || st === "check") return null;
    return st === "checkmate" ? (s.turn === color ? "loss" : "win") : "draw";
  }, [s, st, mode, color]);
  const myTurn = !result && s.turn === color;

  const speakLine = (t: string, extra = "") => {
    setText(t);
    setNote(extra);
    talk(`${t} ${extra}`);
  };
  useEffect(() => {
    talk(text);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const push = (m: Move) => {
    const next = { states: [...game.states, applyMove(s, m)], played: [...game.played, m] };
    setGame(next);
    setHint(null);
    setDanger([]);
    setWarn(null);
    onSave?.({ level, color, moves: next.played.map(uci) });
    if (m.captured) sfx.word();
    else sfx.snap();
    return next.states.at(-1)!;
  };

  // the computer's turn
  useEffect(() => {
    if (result || s.turn === color) return;
    const id = window.setTimeout(() => {
      const m = mode === "pawns" ? pawnRaceMove(s, 1, 60) : chooseMove(s, mode === "mate" ? 2 : level, Math.random, game.states);
      if (!m) return;
      const after = push(m);
      if (mode === "pawns") return speakLine(m.captured ? "I take your pawn!" : `My pawn goes to ${sqName(m.to)}. Your turn!`);
      const over = status(after);
      if (over !== "playing" && over !== "check") return; // the ending speaks for itself
      let extra = "";
      if (cfg.warnThreats) {
        const t = threats(after, color)[0];
        if (t) {
          setDanger([sqName(t.by) + sqName(t.target)]);
          extra = `Careful! Your ${NAME[kindOf(after.board[t.target]!)]} is in danger.`;
        }
      }
      speakLine(describeReply(s, m), extra);
    }, 1100);
    return () => clearTimeout(id);
  }, [s, result]); // eslint-disable-line react-hooks/exhaustive-deps

  // the end of the game
  useEffect(() => {
    if (!result) return;
    if (result === "win") sfx.fanfare();
    const line =
      result === "win"
        ? mode === "pawns" ? "You win! Your pawn made it across!" : `Checkmate! You win! ${env.name}, that was wonderful!`
        : result === "loss"
          ? mode === "pawns" ? "I got across first this time. Want to try again?" : "Checkmate. I won this time. You played well, and every game makes you stronger."
          : mode === "pawns" ? "Nobody can move. It is a draw!" : DRAWS[st] ?? "It is a draw.";
    setDanger([]);
    speakLine(line, lesson && (result === "win" || mode === "game") ? lesson.why : "");
    if (!reported.current) {
      reported.current = true;
      onEnd?.(result, game.played.length);
    }
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = (m: Move) => {
    const gain = m.captured ? moveGain(s, m) : 0;
    push(m);
    setText(gain > 0 ? `You took a ${NAME[kindOf(m.captured!)]}! ${NICE[game.played.length % NICE.length]}` : NICE[(game.played.length >> 1) % NICE.length]);
    setNote("");
  };
  const onMove = (m: Move) => {
    if (!myTurn) return;
    if (mode !== "pawns" && cfg.warnBlunders) {
      const after = applyMove(s, m);
      const w =
        status(after) === "stalemate" && materialLead(s, color) > 0
          ? { text: "Wait! Then the king is not in check but cannot move. That is stalemate, a draw. You can win!", reply: m }
          : blunderCheck(s, m);
      if (w) {
        setWarn({ move: m, w });
        setHint(null);
        speakLine(w.text, "Do you want to pick another move?");
        sfx.whoosh();
        return;
      }
    }
    play(m);
  };
  const showHint = () => {
    const m = mode === "pawns" ? pawnRaceMove(s, 4, 0) : hintMove(s, game.states);
    if (!m) return;
    setHint(uci(m));
    speakLine(mode === "pawns" ? (m.captured ? "You can take this pawn!" : "Try this step.") : explainMove(s, m));
  };
  const undo = () => {
    const n = Math.max(0, game.played.length - (myTurn ? 2 : 1));
    setGame({ states: game.states.slice(0, n + 1), played: game.played.slice(0, n) });
    setHint(null);
    setDanger([]);
    setWarn(null);
    speakLine("OK, take it back. Have another look!");
    onSave?.({ level, color, moves: game.played.slice(0, n).map(uci) });
  };
  const restart = () => {
    if (onAgain) return onAgain();
    reported.current = false;
    setGame(replay(startFen, []));
    setRound((n) => n + 1);
    speakLine("New game! You go first.");
  };
  const illegal = (from: number) => {
    sfx.bonk();
    const p = kindOf(s.board[from]!);
    speakLine(st === "check" ? "Your king is in check. Save him first!" : legalMoves(s, from).length ? `The ${NAME[p]} cannot go there.` : `That ${NAME[p]} cannot move right now.`);
  };

  const lost = (c: Color) => {
    const count = (b: State) => (k: Kind) => b.board.filter((x) => x === mk(k, c)).length;
    const before = count(game.states[0]);
    const now = count(s);
    return (["q", "r", "b", "n", "p"] as Kind[]).flatMap((k) => Array<Piece>(Math.max(0, before(k) - now(k))).fill(mk(k, c)));
  };
  const lead = materialLead(s, color);
  const foeColor: Color = color === "w" ? "b" : "w";

  return (
    <div className="chess-play">
      <div className="play-board" key={round}>
        <Board
          state={s}
          flip={color === "b"}
          theme={env.theme}
          coordinates={cfg.coordinates}
          showMoves={cfg.showMoves}
          movesFrom={myTurn && !warn ? (sq) => (s.board[sq] && colorOf(s.board[sq]!) === color ? legalMoves(s, sq) : []) : undefined}
          onMove={myTurn && !warn ? onMove : undefined}
          onIllegal={illegal}
          lastMove={last}
          arrows={warn ? [uci(warn.move)] : hint ? [hint] : []}
          danger={warn && warn.w.reply !== warn.move ? [uci(warn.w.reply)] : danger}
          checkSquare={st === "check" || st === "checkmate" ? kingSquare(s, s.turn) : undefined}
        />
        {result === "win" && <Confetti />}
      </div>
      <div className="play-side">
        <Bubble who={warn || hint || result ? "🦉" : face} text={text} note={note} tone={result ? "good" : "bad"} onRepeat={() => talk(`${text} ${note}`)} />
        {warn ? (
          <div className="row center wrap">
            <button className="big-btn play" onClick={() => { setWarn(null); speakLine("Good thinking! Look for another move."); }}>↩ Pick another</button>
            <button className="big-btn" onClick={() => play(warn.move)}>Play it anyway</button>
          </div>
        ) : result ? (
          <div className="row center wrap">
            {lesson && (result === "win" || mode === "game") ? (
              <button className="big-btn play next" onClick={lesson.onNext}>➡ Next</button>
            ) : (
              <>
                <button className="big-btn play" onClick={restart}>🔁 Play again</button>
                {lesson && <button className="big-btn" onClick={lesson.onNext}>➡ Go on</button>}
              </>
            )}
            {onExit && <button className="big-btn" onClick={onExit}>🏠 Back</button>}
          </div>
        ) : (
          <>
            <p className="turn">{myTurn ? "👉 Your turn" : `${face} is thinking…`}</p>
            <div className="row center wrap">
              <button className="big-btn" disabled={!myTurn} onClick={showHint}>💡 Hint</button>
              {cfg.undo && <button className="big-btn" disabled={!myTurn || game.played.length < 2} onClick={undo}>↩ Take back</button>}
            </div>
          </>
        )}
        {mode === "game" && (
          <div className="taken">
            <div><b>You took</b> {lost(foeColor).map((p, i) => <PieceIcon key={i} piece={p} size={26} />)} {lead > 0 && <span className="badge">+{lead}</span>}</div>
            <div><b>{foe.icon} took</b> {lost(color).map((p, i) => <PieceIcon key={i} piece={p} size={26} />)} {lead < 0 && <span className="badge">+{-lead}</span>}</div>
          </div>
        )}
      </div>
    </div>
  );
}
