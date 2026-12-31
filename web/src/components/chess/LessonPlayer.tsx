import { useEffect, useMemo, useRef, useState } from "react";
import { parseFen, type State } from "../../lib/chess/engine";
import { practiceSet, drill } from "../../lib/chess/drills";
import { lessonFor, lessonNumber, type Lesson } from "../../lib/chess/lessons";
import { SKILLS, stepStates, type Skill, type Step } from "../../lib/chess/steps";
import type { ChessAction, SavedGame } from "../../lib/chess/progress";
import { sfx } from "../../lib/sounds";
import Confetti from "../Confetti";
import StepView from "./StepView";
import { Bubble, type ChessEnv } from "./shared";

const Stars = ({ n }: { n: number }) => <div className="big-stars" aria-label={`${n} of 3 stars`}>{[1, 2, 3].map((i) => <span key={i} className={i <= n ? "on" : ""} style={{ animationDelay: `${i * 0.25}s` }}>⭐</span>)}</div>;

interface Common {
  env: ChessEnv;
  dispatch: (a: ChessAction) => void;
  onHome: () => void;
}

export function LessonPlayer({ lesson, startStep, saved, env, dispatch, onStars, onNext, onHome, nextTitle }: Common & {
  lesson: Extract<Lesson, { kind: "lesson" }>;
  startStep: number;
  saved: SavedGame | null;
  onStars: (n: number) => void;
  onNext: (() => void) | null;
  nextTitle: string;
}) {
  const states = useMemo(() => stepStates(lesson.steps), [lesson]);
  const [i, setI] = useState(Math.min(startStep, lesson.steps.length - 1));
  const [stars, setStars] = useState<number | null>(null);
  const misses = useRef(0);

  useEffect(() => {
    dispatch({ type: "step", lesson: lesson.id, step: i });
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const texts = lesson.steps.slice(i, i + 2).flatMap((s) => ["why" in s ? s.why : "", s.say]);
    env.warm(texts);
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const done = (first: boolean) => {
    if (!first) misses.current++;
    if (i + 1 < lesson.steps.length) return setI(i + 1);
    const n = misses.current <= 1 ? 3 : misses.current <= 3 ? 2 : 1;
    setStars(n);
    onStars(n);
    dispatch({ type: "finish", lesson: lesson.id, stars: n });
    sfx.fanfare();
    env.talk(`You finished lesson ${lessonNumber(lesson.id)}! You get ${n} ${n === 1 ? "star" : "stars"}.`);
  };

  if (stars !== null)
    return (
      <div className="chess-done">
        <div className="huge">{lesson.icon}</div>
        <h2>You finished “{lesson.title}”!</h2>
        <Stars n={stars} />
        <div className="row center wrap">
          {onNext && <button className="big-btn play next" onClick={onNext}>➡ {nextTitle}</button>}
          <button className="big-btn" onClick={() => { misses.current = 0; setStars(null); setI(0); }}>🔁 Again</button>
          <button className="big-btn" onClick={onHome}>🏠 All lessons</button>
        </div>
        <Confetti />
      </div>
    );
  return (
    <>
      <div className="step-bar">
        <button disabled={i === 0} onClick={() => setI(i - 1)} aria-label="Step back">◀</button>
        <div className="progress"><div className="bar" style={{ width: `${(i / lesson.steps.length) * 100}%` }} /></div>
        <span className="muted">{i + 1} / {lesson.steps.length}</span>
      </div>
      <StepView
        key={i}
        step={lesson.steps[i]}
        start={states[i]}
        env={env}
        game={{
          saved: saved && saved.level === 1 && saved.color === "w" ? saved : null,
          onSave: (g) => dispatch({ type: "save", game: g }),
          onEnd: (result, moves) => dispatch({ type: "game", level: 1, result, moves }),
        }}
        onDone={done}
      />
    </>
  );
}

/** Mixed questions. The score counts first tries; missed questions come back once at the end. */
export function PracticePlayer({ skills, lesson, env, dispatch, onResult, onNext, nextTitle, onLesson, onHome }: Common & {
  skills: Skill[];
  /** Set for a numbered practice; left out for quick practice. */
  lesson?: Lesson;
  onResult: (stars: number) => void;
  onNext: (() => void) | null;
  nextTitle: string;
  onLesson: (id: string) => void;
}) {
  const { cfg } = env;
  const make = () => practiceSet(skills, cfg.practiceQuestions).map((step) => ({ step, counts: true }));
  const [queue, setQueue] = useState<{ step: Step; counts: boolean }[]>(make);
  const [i, setI] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [run, setRun] = useState(0);
  const missed = useRef<Skill[]>([]);
  const graded = useRef(false);
  const total = queue.filter((q) => q.counts).length;
  const over = i >= queue.length;
  const right = results.filter(Boolean).length;
  const pct = Math.round((right / total) * 100);
  const pass = pct >= cfg.passMark;
  const stars = !pass ? 0 : pct >= 95 ? 3 : pct >= 80 ? 2 : 1;
  const weakest = [...new Set(missed.current)].sort((a, b) => missed.current.filter((x) => x === b).length - missed.current.filter((x) => x === a).length)[0];
  const relearn = weakest && lessonFor(weakest);

  useEffect(() => {
    if (lesson) dispatch({ type: "step", lesson: lesson.id, step: 0 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    env.warm(queue.slice(i, i + 2).flatMap(({ step }) => [step.say, "why" in step ? step.why : ""]));
  }, [i, run]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!over || graded.current) return;
    graded.current = true;
    if (pass) {
      if (lesson) dispatch({ type: "finish", lesson: lesson.id, stars });
      onResult(stars);
      sfx.fanfare();
      env.talk(`You got ${right} out of ${total} on the first try. Fantastic!`);
    } else env.talk(`You got ${right} out of ${total} on the first try. ${relearn ? `Let's look at ${relearn.title} once more, and then try again.` : "Let's try again!"}`);
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  const again = () => {
    missed.current = [];
    graded.current = false;
    setResults([]);
    setQueue(make());
    setI(0);
    setRun((n) => n + 1);
  };

  if (over)
    return (
      <div className="chess-done">
        <div className="huge">{pass ? "🎯" : "💪"}</div>
        <h2>{pass ? "Great practice!" : "Good try!"}</h2>
        {pass && <Stars n={stars} />}
        <Bubble text={`${right} of ${total} right on the first try.`} note={weakest ? `Look again at: ${SKILLS[weakest]}` : "Everything was right!"} tone={pass ? "good" : "bad"} />
        <div className="row center wrap">
          {pass && onNext && <button className="big-btn play next" onClick={onNext}>➡ {nextTitle}</button>}
          {!pass && relearn && <button className="big-btn play" onClick={() => onLesson(relearn.id)}>{relearn.icon} Lesson: {relearn.title}</button>}
          <button className="big-btn" onClick={again}>🔁 Practice again</button>
          <button className="big-btn" onClick={onHome}>🏠 All lessons</button>
        </div>
        {pass && <Confetti />}
      </div>
    );

  const { step, counts } = queue[i];
  const start: State = parseFen(step.fen!);
  return (
    <>
      <div className="step-bar">
        <div className="math-dots">
          {queue.map((q, j) => <span key={j} className={`qdot ${j === i ? "cur" : ""} ${j < i && q.counts ? (results[j] ? "ok" : "retry") : ""}`}>{j < i ? (!q.counts || results[j] ? "⭐" : "✓") : q.counts ? j + 1 : "↻"}</span>)}
        </div>
      </div>
      <StepView
        key={`${run}-${i}`}
        step={step}
        start={start}
        env={env}
        auto
        onDone={(first) => {
          const skill = step.skill!;
          dispatch({ type: "answer", skill, ok: first });
          if (counts) {
            setResults((r) => [...r, first]);
            if (!first) {
              missed.current.push(skill);
              setQueue((q) => [...q, { step: drill(skill), counts: false }]);
            }
          }
          setI(i + 1);
        }}
      />
    </>
  );
}
