import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { buildModel, isRequired, judge, sayChar, wordAtProgress, PUNCT_NAMES, type TextModel } from "../lib/textModel";
import { speak, stopSpeaking, prefetch } from "../lib/speech";
import { sfx } from "../lib/sounds";
import type { Settings } from "../lib/settings";
import type { GameEvent } from "../lib/api";
import OnScreenKeyboard from "./OnScreenKeyboard";

export interface ReadingResult {
  accuracy: number;
  stars: number;
  durationMs: number;
}

interface Props {
  text: string;
  settings: Settings;
  onPiece: () => void;
  onEvent: (e: GameEvent) => void;
  onDone: (r: ReadingResult) => void;
}

type Phase = "ready" | "reading" | "typing" | "done";
const PENDING = 0;
const DONE = 1;
const CASE = 2; // accepted, but case was off (lenient mode)

interface State {
  cursor: number;
  status: number[];
  misses: number; // wrong tries at current cursor
  wordErrors: Set<number>;
  doneWords: Set<number>;
  ok: number;
  bad: number;
  stars: number;
  lastKeyAt: number;
  startedAt: number;
}

export default function ReadingPanel({ text, settings, onPiece, onEvent, onDone }: Props) {
  const model: TextModel = useMemo(() => buildModel(text), [text]);
  const voice = { voice: settings.voice, rate: settings.rate };
  const st = useRef<State>(initState(model, settings));
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [wrong, setWrong] = useState<{ index: number; typed: string; k: number } | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  const [pop, setPop] = useState<{ index: number; label: string; k: number } | null>(null);
  const [karaoke, setKaraoke] = useState<{ sentence: number; word: number } | null>(null);
  const [glow, setGlow] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);
  const busySpeaking = useRef(0); // timestamp until which word/sentence speech has priority
  const cursorRef = useRef<HTMLSpanElement>(null);
  const playToken = useRef(0);

  // reset on new text or relevant settings change
  useEffect(() => {
    st.current = initState(model, settings);
    setPhase("ready");
    setWrong(null);
    setTip(null);
    setKaraoke(null);
    stopSpeaking();
    rerender();
    // warm the speech cache: every word plus each sentence
    prefetch([...model.words.filter((w) => w.isWord).map((w) => w.core), ...model.sentences.map((s) => s.text)], settings.voice, settings.rate);
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, settings.punctuationMode, settings.autoSpace]);

  useEffect(() => {
    cursorRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  const say = useCallback(
    async (t: string, opts: { slow?: boolean; priority?: boolean } = {}) => {
      if (opts.priority) busySpeaking.current = Date.now() + 1500;
      await speak(t, { voice: settings.voice, rate: opts.slow ? settings.rate * 0.6 : settings.rate });
      if (opts.priority) busySpeaking.current = 0;
    },
    [settings.voice, settings.rate],
  );

  const playAll = useCallback(async () => {
    const my = ++playToken.current;
    setPhase((p) => (p === "done" ? p : "reading"));
    for (const s of model.sentences) {
      if (playToken.current !== my) return;
      await speak(s.text, {
        ...voice,
        onProgress: settings.karaoke ? (f) => setKaraoke({ sentence: s.index, word: wordAtProgress(model, s, f) }) : undefined,
      });
      if (!settings.karaoke) setKaraoke(null);
      await new Promise((r) => setTimeout(r, 250));
    }
    if (playToken.current !== my) return;
    setKaraoke(null);
    setPhase((p) => (p === "done" ? p : "typing"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, settings.karaoke, settings.voice, settings.rate]);

  const stopPlay = () => {
    playToken.current++;
    stopSpeaking();
    setKaraoke(null);
    setPhase((p) => (p === "reading" || p === "ready" ? "typing" : p));
  };

  const speakWord = (wi: number, spell = false) => {
    const w = model.words[wi];
    if (!w?.core) return;
    if (spell || slow) {
      const letters = w.core.split("").map((c) => sayChar(c)).join(", ");
      say(`${w.core}. ${letters}. ${w.core}.`, { slow: true, priority: true });
    } else say(w.core, { priority: true });
  };

  // Dictation: announce each new word as the cursor enters it.
  const lastAnnounced = useRef(-1);
  useEffect(() => {
    if (!settings.dictation || phase !== "typing") return;
    const c = model.chars[st.current.cursor];
    const wi = c?.wordIndex ?? -1;
    if (wi >= 0 && wi !== lastAnnounced.current && model.words[wi].isWord) {
      lastAnnounced.current = wi;
      say(model.words[wi].core, { priority: true });
    }
  });

  const handleKey = useCallback(
    (typed: string) => {
      const s = st.current;
      if (s.cursor >= model.chars.length) return;
      if (phase === "ready" || phase === "reading") {
        playToken.current++;
        stopSpeaking();
        setKaraoke(null);
        setPhase("typing");
      }
      const exp = model.chars[s.cursor];
      // Ignore keys the child isn't expected to type in this mode.
      if (typed === " " && settings.autoSpace && exp.kind !== "space") return;
      if (settings.punctuationMode === "auto" && /[^A-Za-z0-9 ]/.test(typed) && exp.kind !== "punct") return;

      const now = Date.now();
      const ms = s.lastKeyAt ? now - s.lastKeyAt : undefined;
      s.lastKeyAt = now;
      if (!s.startedAt) s.startedAt = now;
      const word = exp.wordIndex >= 0 ? model.words[exp.wordIndex].core : undefined;
      const verdict = judge(exp.ch, typed, settings.caseMode);

      if (verdict === "ok" || verdict === "case-ok") {
        s.ok++;
        s.status[s.cursor] = verdict === "ok" ? DONE : CASE;
        s.misses = 0;
        onEvent({ type: "key_ok", expected: exp.ch, typed, word, ms });
        if (verdict === "case-ok") setTip(exp.ch === exp.ch.toUpperCase() ? "That one is a BIG letter! Hold ⇧ Shift." : "That one is a small letter.");
        else setTip(null);
        setWrong(null);

        const idx = s.cursor;
        let next = idx + 1;
        // auto-fill chars the child doesn't type
        while (next < model.chars.length && !isRequired(model.chars[next], settings.punctuationMode, settings.autoSpace)) {
          const c = model.chars[next];
          s.status[next] = DONE;
          if (c.kind === "punct" && PUNCT_NAMES[c.ch] && /[.?!,"]/.test(c.ch)) setPop({ index: next, label: PUNCT_NAMES[c.ch], k: now });
          next++;
        }
        s.cursor = next;

        const w = exp.wordIndex >= 0 ? model.words[exp.wordIndex] : null;
        const wordJustDone = !!w && w.isWord && idx + 1 === w.coreEnd && !s.doneWords.has(w.index);
        const sentence = w ? model.sentences[w.sentenceIndex] : null;
        const sentenceJustDone = !!sentence && idx < sentence.end && next >= sentence.end;

        if (wordJustDone && w) {
          s.doneWords.add(w.index);
          if (!s.wordErrors.has(w.index)) s.stars++;
          onEvent({ type: "word_done", word: w.core, meta: s.wordErrors.has(w.index) ? "errors" : "perfect" });
          setGlow(w.index);
          sfx.word();
          onPiece();
          (async () => {
            if (settings.speakWord) await say(w.core, { priority: true });
            if (sentenceJustDone && settings.rereadSentence && next < model.chars.length) {
              await new Promise((r) => setTimeout(r, 200));
              await say(sentence!.text, { priority: true });
            }
          })();
        } else {
          sfx.tick();
          if (settings.speakLetters !== "off" && exp.kind === "letter" && Date.now() > busySpeaking.current) {
            speak(sayChar(exp.ch), voice);
          }
        }

        if (next >= model.chars.length) {
          setPhase("done");
          const total = s.ok + s.bad;
          const result = { accuracy: total ? s.ok / total : 1, stars: s.stars, durationMs: now - s.startedAt };
          setTimeout(async () => {
            sfx.fanfare();
            onDone(result);
            await new Promise((r) => setTimeout(r, 1400));
            await say(model.text, { priority: true });
          }, 600);
        }
      } else {
        s.bad++;
        s.misses++;
        if (exp.wordIndex >= 0) s.wordErrors.add(exp.wordIndex);
        onEvent({ type: "key_err", expected: exp.ch, typed, word, ms });
        sfx.bonk();
        setWrong({ index: s.cursor, typed, k: now });
        if (verdict === "case-wrong") setTip(exp.ch === exp.ch.toUpperCase() ? "Use a BIG letter! Hold ⇧ Shift and press it." : "Use a small letter (no Shift).");
        else if (exp.kind === "punct") setTip(`Type a ${PUNCT_NAMES[exp.ch] ?? exp.ch}: ${exp.ch}`);
        else if (exp.kind === "space") setTip("Press the long SPACE bar.");
        else setTip(null);
        if (s.misses >= settings.hintAfter) {
          setTimeout(() => speak(sayChar(exp.ch), voice), 250);
        }
      }
      rerender();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [model, phase, settings, onPiece, onEvent, onDone, say],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key.length !== 1) return;
      e.preventDefault();
      handleKey(e.key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleKey]);

  // clear transient red letter
  useEffect(() => {
    if (!wrong) return;
    const t = setTimeout(() => setWrong(null), 900);
    return () => clearTimeout(t);
  }, [wrong]);
  useEffect(() => {
    if (glow === null) return;
    const t = setTimeout(() => setGlow(null), 1200);
    return () => clearTimeout(t);
  }, [glow]);
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(null), 1300);
    return () => clearTimeout(t);
  }, [pop]);

  const s = st.current;
  const faded = phase !== "ready" && phase !== "reading";
  const hint = s.misses >= settings.hintAfter;
  const curChar = model.chars[s.cursor];
  const curWord = curChar?.wordIndex ?? -1;

  // long-press to spell
  const pressTimer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const wordDown = (wi: number) => {
    longPressed.current = false;
    pressTimer.current = window.setTimeout(() => {
      longPressed.current = true;
      speakWord(wi, true);
    }, 550);
  };
  const wordUp = (wi: number) => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    if (!longPressed.current) speakWord(wi);
  };

  const textStyle: React.CSSProperties = {
    fontFamily: `${settings.font}, sans-serif`,
    // shrink on small screens (phones) but never above the chosen size
    fontSize: `min(${settings.fontSize}px, ${(settings.fontSize / 5.5).toFixed(2)}vw)`,
    letterSpacing: `${settings.letterSpacing}em`,
    ["--fade" as any]: settings.fadeOpacity,
  };

  // Group chars into word spans and space spans.
  const nodes: React.ReactNode[] = [];
  for (const w of model.words) {
    if (w.start > 0) {
      const sp = model.chars[w.start - 1];
      nodes.push(
        <span key={`s${sp.index}`} className={`ch space ${s.cursor === sp.index && phase === "typing" ? "cursor" : ""}`} ref={s.cursor === sp.index ? cursorRef : undefined}>
          {" "}
          {s.cursor === sp.index && !settings.autoSpace && wrong?.index === sp.index && <span className="wrong-ch" key={wrong.k}>{wrong.typed === " " ? "␣" : wrong.typed}</span>}
        </span>,
      );
    }
    const isKaraoke = karaoke?.word === w.index;
    const inKaraokeSentence = karaoke?.sentence === w.sentenceIndex;
    const hidden = settings.dictation && faded;
    nodes.push(
      <span
        key={`w${w.index}`}
        className={[
          "word",
          s.doneWords.has(w.index) ? "word-done" : "",
          glow === w.index ? "glow" : "",
          isKaraoke ? "karaoke" : "",
          inKaraokeSentence ? "in-sentence" : "",
          curWord === w.index && faded ? "current" : "",
        ].join(" ")}
        onPointerDown={() => wordDown(w.index)}
        onPointerUp={() => wordUp(w.index)}
        onPointerLeave={() => pressTimer.current && clearTimeout(pressTimer.current)}
        onContextMenu={(e) => e.preventDefault()}
        title="Click to hear • hold to spell"
      >
        {model.chars.slice(w.start, w.end).map((c) => {
          const st2 = s.status[c.index];
          const isCur = c.index === s.cursor && phase !== "done";
          const showHidden = hidden && st2 === PENDING && !(isCur && hint);
          return (
            <span
              key={c.index}
              ref={isCur ? cursorRef : undefined}
              className={[
                "ch",
                !faded ? "full" : st2 === DONE ? "done" : st2 === CASE ? "case" : "pending",
                isCur && faded ? "cursor" : "",
                isCur && hint && faded ? "hint" : "",
                isCur && wrong ? "shake" : "",
                showHidden ? "hidden" : "",
              ].join(" ")}
            >
              {c.ch}
              {isCur && wrong && <span className="wrong-ch" key={wrong.k}>{wrong.typed}</span>}
              {pop?.index === c.index && <span className="pop-label" key={pop.k}>{pop.label}</span>}
            </span>
          );
        })}
      </span>,
    );
  }

  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const progress = model.pieceWords.length ? s.doneWords.size / model.pieceWords.length : 0;

  return (
    <div className="reading">
      <div className="reading-controls">
        {phase === "reading" ? (
          <button className="big-btn play" onClick={stopPlay}>⏹ Stop</button>
        ) : (
          <button className="big-btn play" onClick={playAll}>▶ {phase === "ready" ? "Listen" : "Listen again"}</button>
        )}
        <button className={`big-btn ${slow ? "on" : ""}`} onClick={() => setSlow((v) => !v)} title="Slow mode: clicking a word says it slowly and spells it">
          🐢 {slow ? "Slow on" : "Slow"}
        </button>
        {phase === "ready" && <span className="muted">Press ▶ to listen, then type the letters you see!</span>}
        <div className="progress"><div className="bar" style={{ width: `${progress * 100}%` }} /></div>
      </div>

      <div className={`text-area ${faded ? "faded" : ""}`} style={textStyle}>
        {nodes}
      </div>

      <div className="tip-row">{tip && <div className="tip" key={tip}>{tip}</div>}</div>

      {/* A phone has no physical keyboard, so always show ours on touch screens. */}
      {(settings.keyboard !== "off" || touch) && phase !== "done" && (
        <OnScreenKeyboard target={curChar?.ch} highlight={settings.keyboard === "highlight" && faded} strong={hint && faded} onKey={handleKey} />
      )}
    </div>
  );
}

function initState(model: TextModel, settings: Settings): State {
  const status = model.chars.map(() => PENDING);
  let cursor = 0;
  while (cursor < model.chars.length && !isRequired(model.chars[cursor], settings.punctuationMode, settings.autoSpace)) {
    status[cursor] = DONE;
    cursor++;
  }
  return { cursor, status, misses: 0, wordErrors: new Set(), doneWords: new Set(), ok: 0, bad: 0, stars: 0, lastKeyAt: 0, startedAt: 0 };
}
