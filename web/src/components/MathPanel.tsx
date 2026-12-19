import { useCallback, useEffect, useState } from "react";
import { questionSpeech, type Question } from "../lib/mathGen";
import { speak } from "../lib/speech";
import { sfx } from "../lib/sounds";
import type { Settings } from "../lib/settings";
import type { GameEvent } from "../lib/api";

interface Props {
  questions: Question[];
  settings: Settings;
  onPiece: () => void;
  onEvent: (e: GameEvent) => void;
  onDone: (r: { accuracy: number; stars: number; durationMs: number }) => void;
  onNewSet: () => void;
}

const COLORS = ["#ff7043", "#42a5f5", "#ab47bc"];

export default function MathPanel({ questions, settings, onPiece, onEvent, onDone, onNewSet }: Props) {
  const [qi, setQi] = useState(0);
  const [input, setInput] = useState("");
  const [tries, setTries] = useState(0);
  const [results, setResults] = useState<("ok" | "retry" | null)[]>([]);
  const [shake, setShake] = useState(0);
  const [solved, setSolved] = useState(false);
  const [startedAt] = useState(Date.now());
  const [stats, setStats] = useState({ ok: 0, bad: 0, stars: 0 });
  const voice = { voice: settings.voice, rate: settings.rate };
  const q = questions[qi];
  const finished = qi >= questions.length;

  useEffect(() => {
    setQi(0);
    setInput("");
    setTries(0);
    setResults(questions.map(() => null));
    setSolved(false);
    setStats({ ok: 0, bad: 0, stars: 0 });
  }, [questions]);

  useEffect(() => {
    if (q && !solved) speak(questionSpeech(q), voice);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qi, questions]);

  const submit = useCallback(() => {
    if (!q || solved || input === "") return;
    const val = Number(input);
    if (val === q.answer) {
      sfx.ding();
      setSolved(true);
      onEvent({ type: "math_ok", expected: String(q.answer), typed: input, word: questionSpeech(q, true), meta: q.category });
      const perfect = tries === 0;
      const ns = { ok: stats.ok + 1, bad: stats.bad, stars: stats.stars + (perfect ? 1 : 0) };
      setStats(ns);
      setResults((r) => r.map((x, i) => (i === qi ? (perfect ? "ok" : "retry") : x)));
      onPiece();
      speak(`${questionSpeech(q, true)}. ${perfect ? pick(["Great job!", "Yes!", "Super!", "You got it!"]) : "Well done!"}`, voice).then(() => {
        setTimeout(() => {
          setQi((i) => i + 1);
          setInput("");
          setTries(0);
          setSolved(false);
          if (qi + 1 >= questions.length) {
            sfx.fanfare();
            const total = ns.ok + ns.bad;
            onDone({ accuracy: total ? ns.ok / total : 1, stars: ns.stars, durationMs: Date.now() - startedAt });
          }
        }, 300);
      });
    } else {
      sfx.bonk();
      setShake((k) => k + 1);
      setTries((t) => t + 1);
      setStats((s) => ({ ...s, bad: s.bad + 1 }));
      onEvent({ type: "math_err", expected: String(q.answer), typed: input, word: questionSpeech(q, true), meta: q.category });
      setInput("");
      if (tries + 1 >= settings.math.helperAfter) speak("Let's count together. Look at the helper!", voice);
      else speak("Try again!", voice);
    }
  }, [q, solved, input, tries, stats, qi, questions.length, onEvent, onPiece, onDone, settings.math.helperAfter, startedAt]);

  const typeDigit = (d: string) => {
    if (solved || finished) return;
    setInput((v) => (v.length >= 4 ? v : v === "0" ? d : v + d));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (/^[0-9]$/.test(e.key)) typeDigit(e.key);
      else if (e.key === "Backspace") setInput((v) => v.slice(0, -1));
      else if (e.key === "Enter") submit();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (finished) {
    return (
      <div className="math done-card">
        <div className="huge">🎉</div>
        <h2>All {questions.length} done!</h2>
        <p>⭐ {stats.stars} first-try answers</p>
        <button className="big-btn play" onClick={onNewSet}>New questions</button>
      </div>
    );
  }
  if (!q) return null;

  const showHelper = settings.math.dotsMode || tries >= settings.math.helperAfter;
  const blankBox = (
    <span className={`blank ${solved ? "solved" : ""}`} key={`b${shake}`}>
      {solved ? q.answer : input || "?"}
    </span>
  );

  return (
    <div className="math">
      <div className="math-dots">
        {questions.map((_, i) => (
          <span key={i} className={`qdot ${i === qi ? "cur" : ""} ${results[i] ?? ""}`}>{results[i] === "ok" ? "⭐" : results[i] === "retry" ? "✓" : i + 1}</span>
        ))}
      </div>

      <div className={`equation ${shake ? "shake-once" : ""}`} key={`eq${shake}`}>
        {q.terms.map((t, i) => (
          <span key={i} className="term-wrap">
            {i > 0 && <span className="op">{q.ops[i - 1] === "+" ? "+" : "−"}</span>}
            {i === q.blank ? blankBox : <span className="num" style={{ color: COLORS[i % 3] }}>{t}</span>}
          </span>
        ))}
        <span className="op">=</span>
        {q.blank === q.terms.length ? blankBox : <span className="num">{q.result}</span>}
        <button className="icon-btn" title="Read it to me" onClick={() => speak(questionSpeech(q), voice)}>🔊</button>
      </div>

      {showHelper && <Helper q={q} reveal={solved} />}

      <div className="numpad">
        {"789456123".split("").map((d) => (
          <button key={d} className="num-key" onClick={() => typeDigit(d)}>{d}</button>
        ))}
        <button className="num-key alt" onClick={() => setInput((v) => v.slice(0, -1))}>⌫</button>
        <button className="num-key" onClick={() => typeDigit("0")}>0</button>
        <button className="num-key ok" onClick={submit}>✓</button>
      </div>
    </div>
  );
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Visual helper: dot groups for small numbers, a number line for bigger ones. */
function Helper({ q, reveal }: { q: Question; reveal: boolean }) {
  const biggest = Math.max(q.result, ...q.terms);
  if (biggest <= 20) {
    // Show each known term as dots. Subtracted terms are crossed out from the running pile.
    const groups = q.terms.map((t, i) => ({ n: t, op: i === 0 ? "+" : q.ops[i - 1], hidden: i === q.blank && !reveal, color: COLORS[i % 3] }));
    return (
      <div className="helper dots-helper">
        {groups.map((g, i) => (
          <div key={i} className="dot-group">
            {i > 0 && <span className="op small">{g.op === "+" ? "+" : "−"}</span>}
            <div className="dots">
              {g.hidden ? <span className="qmark">?</span> : Array.from({ length: g.n }, (_, k) => (
                <span key={k} className={`dot ${g.op === "-" ? "minus" : ""}`} style={{ background: g.op === "-" ? "transparent" : g.color, borderColor: g.color }} />
              ))}
              {!g.hidden && g.n === 0 && <span className="muted">0</span>}
            </div>
          </div>
        ))}
        <div className="dot-group">
          <span className="op small">=</span>
          <div className="dots">
            {q.blank === q.terms.length && !reveal ? <span className="qmark">?</span> : Array.from({ length: q.result }, (_, k) => <span key={k} className="dot" style={{ background: "#66bb6a", borderColor: "#43a047" }} />)}
          </div>
        </div>
      </div>
    );
  }
  // Number line with hops from the first term.
  const max = Math.ceil((biggest + 1) / 10) * 10;
  const W = 640;
  const x = (v: number) => 20 + (v / max) * (W - 40);
  const hops: { from: number; to: number; label: string }[] = [];
  let v = q.terms[0];
  q.ops.forEach((op, i) => {
    const t = q.terms[i + 1];
    const to = op === "+" ? v + t : v - t;
    hops.push({ from: v, to, label: `${op === "+" ? "+" : "−"}${i + 1 === q.blank && !reveal ? "?" : t}` });
    v = to;
  });
  return (
    <svg className="helper numline" viewBox={`0 0 ${W} 120`}>
      <line x1={20} y1={90} x2={W - 20} y2={90} stroke="#555" strokeWidth={3} />
      {Array.from({ length: max / 10 + 1 }, (_, i) => (
        <g key={i}>
          <line x1={x(i * 10)} y1={82} x2={x(i * 10)} y2={98} stroke="#555" strokeWidth={2} />
          <text x={x(i * 10)} y={116} textAnchor="middle" fontSize={13}>{i * 10}</text>
        </g>
      ))}
      {hops.map((h, i) => {
        const mid = (x(h.from) + x(h.to)) / 2;
        const showFrom = !(i === 0 && q.blank === 0 && !reveal);
        return (
          <g key={i}>
            <path d={`M${x(h.from)},88 Q${mid},${20 + i * 8} ${x(h.to)},88`} fill="none" stroke={COLORS[(i + 1) % 3]} strokeWidth={3} markerEnd="" />
            <text x={mid} y={30 + i * 8} textAnchor="middle" fontSize={16} fontWeight={700} fill={COLORS[(i + 1) % 3]}>{h.label}</text>
            {showFrom && i === 0 && <circle cx={x(h.from)} cy={90} r={6} fill={COLORS[0]} />}
          </g>
        );
      })}
      {(reveal || q.blank !== q.terms.length) && <circle cx={x(q.result)} cy={90} r={7} fill="#43a047" />}
    </svg>
  );
}
