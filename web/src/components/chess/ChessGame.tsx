import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type DressUpStatus, type Profile } from "../../lib/api";
import { START_FEN, type Color, type Level } from "../../lib/chess/engine";
import { sayable } from "../../lib/chess/coach";
import { LESSONS, UNITS, lessonById, lessonNumber } from "../../lib/chess/lessons";
import { applyChess, autoLevel, cleanProgress, lessonOpen, nextLesson, reviewSkills, THEMES, type ChessAction, type ChessProgress } from "../../lib/chess/progress";
import type { Skill } from "../../lib/chess/steps";
import { prefetch, speak, stopSpeaking } from "../../lib/speech";
import { setMuted as muteSfx, sfx } from "../../lib/sounds";
import { LessonPlayer, PracticePlayer } from "./LessonPlayer";
import PlayGame from "./PlayGame";
import { OPPONENTS, type ChessEnv } from "./shared";
import "./chess.css";

type Screen =
  | { at: "home" }
  | { at: "lesson"; id: string; run: number }
  | { at: "review"; skills: Skill[] }
  | { at: "pick" }
  | { at: "game"; level: Level; color: Color; resume: boolean; run: number };

interface Props {
  profile: Profile;
  /** The parent area is open on top. */
  paused: boolean;
  onLeave: (mode: "reading" | "math") => void;
  /** Stars were saved; the top bar can reload. */
  onStars: () => void;
}

const LEVELS: Level[] = [1, 2, 3, 4];

export default function ChessGame({ profile, paused, onLeave, onStars }: Props) {
  const cfg = profile.settings.chess;
  const [status, setStatus] = useState<DressUpStatus | null>(null);
  const [progress, setProgress] = useState<ChessProgress | null>(null);
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState<Screen>({ at: "home" });
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const muteKey = `chessMuted:${profile.id}`;
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(muteKey) === "1";
    } catch {
      return false;
    }
  });

  // ---------- sound ----------
  const quiet = muted || !cfg.voice;
  const quietRef = useRef(quiet);
  quietRef.current = quiet;
  useEffect(() => {
    muteSfx(muted || !cfg.sounds);
    return () => muteSfx(false);
  }, [muted, cfg.sounds]);
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => {
    if (paused) stopSpeaking();
  }, [paused]);
  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    if (m) stopSpeaking();
    try {
      localStorage.setItem(muteKey, m ? "1" : "0");
    } catch {
      /* ignore */
    }
  };
  const { voice, rate } = profile.settings;
  const env: ChessEnv = useMemo(
    () => ({
      cfg,
      theme: progress?.theme ?? "wood",
      name: profile.name,
      talk: (t) => {
        stopSpeaking();
        return quietRef.current ? Promise.resolve() : speak(sayable(t), { voice, rate });
      },
      warm: (texts) => {
        if (!quietRef.current) prefetch(texts.map((t) => sayable(t.replaceAll("{name}", profile.name))), voice, rate);
      },
    }),
    [cfg, progress?.theme, profile.name, voice, rate],
  );

  // ---------- progress ----------
  const load = useCallback(() => {
    setFailed(false);
    api.chess(profile.id).then((r) => {
      setStatus(r.status);
      setProgress(cleanProgress(r.progress));
    }).catch(() => setFailed(true));
  }, [profile.id]);
  useEffect(load, [load]);

  // One request at a time, so moves and answers are saved in the order they happened.
  const queue = useRef(Promise.resolve());
  const dispatch = useCallback((a: ChessAction) => {
    setProgress((p) => p && applyChess(p, a));
    queue.current = queue.current.then(() => api.chessAction(profile.id, a)).then(() => {}, () => {});
  }, [profile.id]);

  // ---------- play time and stars, saved as a session ----------
  const session = useRef<{ id: number; started: number; stars: number } | null>(null);
  const saveSession = useCallback(() => {
    const s = session.current;
    if (!s) return Promise.resolve();
    return api.finishSession(s.id, { accuracy: null, durationMs: Date.now() - s.started, piecesEarned: 0, completedPuzzle: false, stars: s.stars }).then(() => {}, () => {});
  }, []);
  const pendingStars = useRef(0);
  const award = (n: number) => {
    if (n <= 0) return;
    if (!session.current) {
      pendingStars.current += n;
      return;
    }
    session.current.stars += n;
    saveSession().then(onStars);
  };
  const open = !!status?.unlocked;
  const limitMs = cfg.dailyMinutes * 60000;
  const msBefore = status?.msToday ?? 0;
  useEffect(() => {
    if (!open || (limitMs > 0 && msBefore >= limitMs)) {
      if (open) setTimeLeft(0);
      return;
    }
    let alive = true;
    const started = Date.now();
    api.startSession({ profileId: profile.id, kind: "chess" }).then(({ id }) => {
      if (!alive) return;
      session.current = { id, started, stars: pendingStars.current };
      if (pendingStars.current) saveSession().then(onStars);
    }).catch(() => {});
    const tick = window.setInterval(() => setTimeLeft(limitMs > 0 ? Math.max(0, limitMs - msBefore - (Date.now() - started)) : null), 1000);
    const beat = window.setInterval(saveSession, 20000);
    window.addEventListener("pagehide", saveSession);
    return () => {
      alive = false;
      clearInterval(tick);
      clearInterval(beat);
      window.removeEventListener("pagehide", saveSession);
      saveSession();
      session.current = null;
    };
  }, [open, profile.id, limitMs, msBefore]); // eslint-disable-line react-hooks/exhaustive-deps
  const timeUp = limitMs > 0 && timeLeft !== null && timeLeft <= 0;
  useEffect(() => {
    if (timeUp) env.talk(`Chess time is finished for today, ${profile.name}. Your place is saved!`);
  }, [timeUp]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- greeting ----------
  const nextId = progress && nextLesson(progress);
  const nextOne = lessonById(nextId);
  const greeted = useRef(false);
  useEffect(() => {
    if (!open || !progress || greeted.current || timeUp || paused) return;
    greeted.current = true;
    if (!navigator.userActivation?.hasBeenActive) return; // browsers block sound before the first tap
    const started = Object.keys(progress.lessons).length > 0;
    env.talk(nextOne ? `${started ? "Welcome back" : "Hello"}, ${profile.name}! ${started ? "Let's go on with" : "Let's start with"} lesson ${lessonNumber(nextOne.id)}, ${nextOne.title}.` : `Welcome back, ${profile.name}! You know all the lessons. Let's play!`);
  }, [open, progress]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <div className="chess-done"><p>Chess could not load.</p><button className="big-btn play" onClick={load}>🔁 Try again</button></div>;
  if (!progress) return <div className="chess-done"><p>Loading…</p></div>;
  if (!open)
    return (
      <div className="chess-done">
        <div className="huge">🔒</div>
        <h2>Chess opens after your reading and math!</h2>
        <div className="row center wrap">
          <button className="big-btn play" disabled={status?.readingDone} onClick={() => onLeave("reading")}>{status?.readingDone ? "✅" : "📖"} Reading</button>
          <button className="big-btn play" disabled={status?.mathDone} onClick={() => onLeave("math")}>{status?.mathDone ? "✅" : "➕"} Math</button>
        </div>
      </div>
    );
  if (timeUp)
    return (
      <div className="chess-done">
        <div className="huge">🌙</div>
        <h2>Chess time is finished for today!</h2>
        <p>Your place is saved. See you tomorrow!</p>
        <div className="row center wrap">
          <button className="big-btn play" onClick={() => onLeave("reading")}>📖 Read a story</button>
          <button className="big-btn play" onClick={() => onLeave("math")}>➕ Do some math</button>
        </div>
      </div>
    );

  const guided = cfg.order === "guided";
  const go = (s: Screen) => {
    stopSpeaking();
    sfx.tick();
    setScreen(s);
  };
  const home = () => go({ at: "home" });
  const openLesson = (id: string) => go({ at: "lesson", id, run: Date.now() });
  const gamesOpen = !cfg.gamesAfterLessons || !!progress.lessons.mate?.done;
  const fixed: Level | null = cfg.opponent === "choose" ? null : cfg.opponent === "auto" ? autoLevel(progress.games) : (Number(cfg.opponent) as Level);
  const wins = (lv: Level) => progress.games.filter((g) => g.level === lv && g.result === "win").length;
  const done = LESSONS.filter((l) => progress.lessons[l.id]?.done).length;
  const after = (id: string) => {
    const n = LESSONS[lessonNumber(id)];
    return n ? { onNext: () => openLesson(n.id), nextTitle: n.title } : { onNext: () => go({ at: "pick" }), nextTitle: "Play a game" };
  };

  let title = "♟️ Chess with Olive";
  let body: React.ReactNode;
  if (screen.at === "lesson") {
    const l = lessonById(screen.id)!;
    title = `${lessonNumber(l.id)}. ${l.title}`;
    const best = progress.lessons[l.id]?.stars ?? 0;
    body =
      l.kind === "lesson" ? (
        <LessonPlayer key={screen.run} lesson={l} startStep={progress.lessons[l.id]?.step ?? 0} saved={progress.saved} env={env} dispatch={dispatch} onStars={(n) => award(n - best)} onHome={home} {...after(l.id)} />
      ) : (
        <PracticePlayer key={screen.run} lesson={l} skills={l.skills} env={env} dispatch={dispatch} onResult={(n) => award(n - best)} onLesson={openLesson} onHome={home} {...after(l.id)} />
      );
  } else if (screen.at === "review") {
    title = "🎯 Quick practice";
    body = <PracticePlayer skills={screen.skills} env={env} dispatch={dispatch} onResult={() => award(1)} onLesson={openLesson} onNext={nextOne ? () => openLesson(nextOne.id) : null} nextTitle={nextOne?.title ?? ""} onHome={home} />;
  } else if (screen.at === "pick") {
    title = "Who do you want to play?";
    body = <PickOpponent fixed={fixed} wins={wins} onPick={(level, color) => go({ at: "game", level, color, resume: false, run: Date.now() })} talk={env.talk} />;
  } else if (screen.at === "game") {
    const { level, color, resume, run } = screen;
    title = `${OPPONENTS[level].icon} ${OPPONENTS[level].name}`;
    body = (
      <PlayGame
        key={run}
        mode="game"
        startFen={START_FEN}
        level={level}
        color={color}
        env={env}
        intro={color === "w" ? "Let's play! You are white, so you go first." : "Let's play! You are black, so I go first."}
        resume={resume ? progress.saved : null}
        onSave={(g) => dispatch({ type: "save", game: g })}
        onEnd={(result, moves) => {
          dispatch({ type: "game", level, result, moves });
          award(result === "win" ? level + 1 : 1);
        }}
        onExit={home}
        onAgain={() => go({ at: "game", level: fixed ?? level, color, resume: false, run: Date.now() })}
      />
    );
  }

  const review = reviewSkills(progress, 4);
  return (
    <div className="chess">
      <header className="chess-head">
        {screen.at !== "home" && <button className="big-btn" onClick={home}>⬅ Lessons</button>}
        <h2>{title}</h2>
        {timeLeft !== null && <span className="badge">⏰ {Math.ceil(timeLeft / 60000)} min</span>}
        {(cfg.voice || cfg.sounds) && (
          <button className="big-btn mute" aria-pressed={muted} aria-label={muted ? "Turn sound on" : "Turn sound off"} title={muted ? "Turn sound on" : "Turn sound off"} onClick={toggleMute}>{muted ? "🔇" : "🔊"}</button>
        )}
      </header>
      {screen.at !== "home" ? body : (
        <div className="chess-home">
          <section className="chess-top">
            {nextOne && (
              <button className="continue" onClick={() => openLesson(nextOne.id)}>
                <span className="huge">{nextOne.icon}</span>
                <span>
                  <small>{done || progress.current ? "Continue where you left off" : "Start here"}</small>
                  <b>{lessonNumber(nextOne.id)}. {nextOne.title}</b>
                  <span>{nextOne.about}</span>
                </span>
                <span className="go">▶</span>
              </button>
            )}
            <div className="chess-actions">
              {progress.saved && gamesOpen && progress.saved.moves.length > 0 && (
                <button className="big-btn play" onClick={() => go({ at: "game", level: progress.saved!.level, color: progress.saved!.color, resume: true, run: Date.now() })}>▶ Go on with {OPPONENTS[progress.saved.level].icon}</button>
              )}
              <button className="big-btn" disabled={!gamesOpen} title={gamesOpen ? "" : "Opens after the checkmate lesson"} onClick={() => go({ at: "pick" })}>{gamesOpen ? "♟️" : "🔒"} Play a game</button>
              <button className="big-btn" disabled={!review.length} title={review.length ? "" : "Finish a lesson first"} onClick={() => go({ at: "review", skills: review })}>🎯 Quick practice</button>
            </div>
          </section>
          <div className="row wrap chess-sum">
            <div className="progress"><div className="bar" style={{ width: `${(done / LESSONS.length) * 100}%` }} /></div>
            <span>{done} of {LESSONS.length} lessons</span>
            <span className="swatches" aria-label="Board colors">
              {THEMES.map((t) => <button key={t} className={`theme-dot theme-${t} ${progress.theme === t ? "on" : ""}`} title={`${t} board`} aria-label={`${t} board`} onClick={() => { sfx.tick(); dispatch({ type: "theme", theme: t }); }} />)}
            </span>
          </div>
          {UNITS.map((u) => (
            <section key={u.title}>
              <h3>{u.icon} {u.title}</h3>
              <div className="lesson-grid">
                {u.lessons.map((l) => {
                  const p = progress.lessons[l.id];
                  const can = lessonOpen(progress, l.id, guided) || l.id === nextId;
                  return (
                    <div key={l.id} className={`lesson-card ${l.kind} ${p?.done ? "done" : ""} ${l.id === nextId ? "here" : ""} ${can ? "" : "locked"}`}>
                      <button className="lesson-open" disabled={!can} onClick={() => openLesson(l.id)}>
                        <span className="num">{lessonNumber(l.id)}</span>
                        <span className="icon">{can ? l.icon : "🔒"}</span>
                        <span className="txt"><b>{l.title}</b><small>{l.about}</small></span>
                        <span className="got">{p?.stars ? "⭐".repeat(p.stars) : p?.done ? "✓" : ""}</span>
                      </button>
                      {!quiet && <button className="hear" aria-label={`Read aloud: ${l.title}`} title="Read aloud" onClick={() => env.talk(`Lesson ${lessonNumber(l.id)}. ${l.title}. ${l.about}`)}>🔊</button>}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function PickOpponent({ fixed, wins, onPick, talk }: { fixed: Level | null; wins: (l: Level) => number; onPick: (l: Level, c: Color) => void; talk: ChessEnv["talk"] }) {
  const [color, setColor] = useState<Color | "any">("w");
  useEffect(() => {
    talk("Pick who you want to play. The snail is the easiest, and the dragon is the hardest.");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (l: Level) => onPick(l, color === "any" ? (Math.random() < 0.5 ? "w" : "b") : color);
  return (
    <div className="chess-done">
      <div className="foes">
        {(fixed ? [fixed] : LEVELS).map((l) => (
          <button key={l} className="foe" onClick={() => start(l)}>
            <span className="huge">{OPPONENTS[l].icon}</span>
            <b>{OPPONENTS[l].name}</b>
            <small>{OPPONENTS[l].about}</small>
            <span>{wins(l) ? `🏆 ${wins(l)}` : " "}</span>
          </button>
        ))}
      </div>
      <div className="row center wrap">
        {([["w", "⚪ White"], ["b", "⚫ Black"], ["any", "🎲 Surprise me"]] as const).map(([c, label]) => (
          <button key={c} className={`chip ${color === c ? "on" : ""}`} aria-pressed={color === c} onClick={() => setColor(c)}>{label}</button>
        ))}
      </div>
    </div>
  );
}
