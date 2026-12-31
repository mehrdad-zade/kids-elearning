import { useCallback, useEffect, useRef, useState } from "react";
import { api, SessionLogger, type DressUpStatus, type GameEvent, type Profile, type Rewards, type TextRow } from "./lib/api";
import { buildModel } from "./lib/textModel";
import { generateSet, type Question } from "./lib/mathGen";
import { BUILTIN_IMAGES, builtinSvgUrl } from "./lib/builtinImages";
import { speak, stopSpeaking } from "./lib/speech";
import { sfx } from "./lib/sounds";
import ReadingPanel, { type ReadingResult } from "./components/ReadingPanel";
import MathPanel from "./components/MathPanel";
import PuzzleBoard from "./components/PuzzleBoard";
import ParentArea, { PhoneLink } from "./components/ParentArea";
import DressUpGame from "./components/DressUpGame";
import ChessGame from "./components/chess/ChessGame";
import Confetti from "./components/Confetti";

function useNarrow() {
  const q = "(max-width: 900px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return narrow;
}
const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

type Mode = "reading" | "math" | "dressup" | "chess";
const STICKERS = ["🌟", "🦄", "🚀", "🌈", "🐬", "🦖", "🍦", "🏆", "🎈", "🐞", "🌻", "👑", "🐳", "🎨", "🍓", "🦋"];

interface Activity {
  key: number;
  kind: "reading" | "math";
  imageKey: string;
  imageTitle: string;
  seed: number;
  pieces: number;
  text?: TextRow;
  questions?: Question[];
}

const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const lsSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export function imageUrl(key: string): string {
  const [kind, a, b] = key.split(":");
  if (kind === "builtin") return builtinSvgUrl(a, Number(b) || 1);
  return `/images/${a}`;
}

export default function App() {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [activeId, setActiveId] = useState<number | null>(() => Number(lsGet("activeProfile")) || null);
  const [parentOpen, setParentOpen] = useState(false);
  const [mode, setMode] = useState<Mode>((lsGet("mode") as Mode) || "reading");
  const [texts, setTexts] = useState<TextRow[]>([]);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [earned, setEarned] = useState(0);
  const [result, setResult] = useState<ReadingResult | null>(null);
  const [puzzleDone, setPuzzleDone] = useState(false);
  const [rewards, setRewards] = useState<Rewards | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const narrow = useNarrow();
  const [mobileView, setMobileView] = useState<"activity" | "puzzle">("activity");
  const [placed, setPlaced] = useState(0);
  const logger = useRef<SessionLogger | null>(null);
  const summary = useRef({ accuracy: null as number | null, durationMs: 0, stars: 0 });

  const profile = profiles?.find((p) => p.id === activeId) ?? null;
  const chessOn = !!profile?.settings.chess.enabled;
  const [chessRev, setChessRev] = useState(0); // reload chess after a parent may have changed its progress
  const dressUpOn = !!profile?.settings.games.dressUp;
  const unlockRule = !!profile?.settings.games.unlockAfterLearning;
  // Kept with its profile id, so one child's unlock never shows for another.
  const [dress, setDress] = useState<{ profileId: number; status: DressUpStatus } | null>(null);
  const dressRef = useRef(dress);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const dressStatus = dress && dress.profileId === profile?.id ? dress.status : null;
  const dressUpOpen = dressUpOn && !!dressStatus?.unlocked;
  // Fall back to reading if the last game used is hidden or locked now.
  useEffect(() => {
    if (profile && mode === "dressup" && (!dressUpOn || (dressStatus && !dressStatus.unlocked))) setMode("reading");
    if (profile && mode === "chess" && !chessOn) setMode("reading");
  }, [profile?.id, dressUpOn, dressStatus, chessOn, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadProfiles = useCallback(async () => {
    const ps = await api.profiles();
    setProfiles(ps);
    if (activeId && !ps.some((p) => p.id === activeId)) setActiveId(null);
  }, [activeId]);
  useEffect(() => {
    loadProfiles();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadTexts = useCallback(async () => {
    if (!profile) return [];
    const t = await api.texts(profile.id);
    setTexts(t);
    return t;
  }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadRewards = useCallback(() => {
    if (profile) api.rewards(profile.id).then(setRewards);
  }, [profile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadDressUp = useCallback(
    async (celebrate = false) => {
      if (!profile || !dressUpOn) return;
      const locked: DressUpStatus = { unlocked: false, readingDone: false, mathDone: false, msToday: 0 };
      const status = await api.dressUp(profile.id).catch(() => null);
      const known = dressRef.current?.profileId === profile.id ? dressRef.current : null;
      if (celebrate && status?.unlocked && known && !known.status.unlocked) setJustUnlocked(true);
      dressRef.current = status ? { profileId: profile.id, status } : known ?? { profileId: profile.id, status: locked };
      setDress(dressRef.current);
    },
    [profile?.id, dressUpOn], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    setJustUnlocked(false);
    loadDressUp();
    // It locks again on a new day, and another device may have finished a session.
    const onShow = () => document.visibilityState === "visible" && loadDressUp();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [loadDressUp, unlockRule]);
  const afterFinish = useCallback(() => {
    loadRewards();
    loadDressUp(true);
  }, [loadRewards, loadDressUp]);

  useEffect(() => {
    if (activeId) lsSet("activeProfile", String(activeId));
  }, [activeId]);
  useEffect(() => lsSet("mode", mode), [mode]);

  const pickImage = async (): Promise<{ key: string; title: string }> => {
    const uploads = (await api.images().catch(() => [])).filter((i) => i.enabled);
    const pool = [
      ...uploads.map((u) => ({ key: `upload:${u.filename}`, title: u.name })),
      ...BUILTIN_IMAGES.map((b) => ({ key: `builtin:${b.id}:${Math.floor(Math.random() * 1e6)}`, title: b.name })),
    ];
    // Prefer the family's own photos when there are some.
    const pref = uploads.length && Math.random() < 0.6 ? pool.slice(0, uploads.length) : pool;
    return pref[Math.floor(Math.random() * pref.length)];
  };

  const start = useCallback(
    async (kind: "reading" | "math", text?: TextRow) => {
      if (!profile) return;
      stopSpeaking();
      logger.current?.close();
      const img = await pickImage();
      let pieces = 10;
      let questions: Question[] | undefined;
      if (kind === "reading") {
        if (!text) return setActivity(null);
        pieces = buildModel(text.body).pieceWords.length;
      } else {
        questions = generateSet(profile.settings.math.slots, profile.settings.math.shuffle);
        pieces = questions.length;
      }
      const { id } = await api.startSession({ profileId: profile.id, kind, textId: text?.id ?? null, imageKey: img.key });
      logger.current = new SessionLogger(id);
      summary.current = { accuracy: null, durationMs: 0, stars: 0 };
      setEarned(0);
      setPlaced(0);
      setMobileView("activity");
      setResult(null);
      setPuzzleDone(false);
      setActivity({ key: Date.now(), kind, imageKey: img.key, imageTitle: img.title, seed: Math.floor(Math.random() * 1e9), pieces, text, questions });
      if (kind === "reading") lsSet(`lastText:${profile.id}`, String(text!.id));
    },
    [profile],
  );

  // When a profile or mode is chosen, start something.
  useEffect(() => {
    if (!profile) return;
    loadRewards();
    loadTexts().then((t) => {
      if (mode === "dressup" || mode === "chess") {
        stopSpeaking();
        logger.current?.close();
        logger.current = null;
        setActivity(null);
      } else if (mode === "math") start("math");
      else {
        const last = Number(lsGet(`lastText:${profile.id}`));
        const text = t.find((x) => x.id === last) ?? t[0];
        start("reading", text);
      }
    });
    return () => logger.current?.close();
  }, [profile?.id, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const onEvent = useCallback((e: GameEvent) => logger.current?.log(e), []);
  const onPiece = useCallback(() => setEarned((n) => n + 1), []);
  const finishSession = (completedPuzzle: boolean) => {
    if (!logger.current || !activity) return;
    logger.current
      .finish({ ...summary.current, piecesEarned: earned, completedPuzzle, pieces: activity.pieces, puzzleTitle: activity.imageTitle })
      .then(afterFinish);
  };
  const onDone = useCallback(
    (r: ReadingResult) => {
      summary.current = { accuracy: r.accuracy, durationMs: r.durationMs, stars: r.stars };
      setResult(r);
      // On a phone, hop over to the puzzle after the celebration so the child can place the pieces.
      setTimeout(() => setMobileView("puzzle"), 2500);
      if (logger.current && activity) {
        logger.current
          .finish({ ...summary.current, piecesEarned: activity.pieces, completedPuzzle: puzzleDone, pieces: activity.pieces, puzzleTitle: activity.imageTitle })
          .then(afterFinish);
      }
    },
    [activity, puzzleDone, afterFinish],
  );
  const onPuzzleComplete = () => {
    setPuzzleDone(true);
    sfx.fanfare();
    if (profile) speak(`Wow, ${profile.name}! You finished the picture!`, { voice: profile.settings.voice, rate: profile.settings.rate });
    finishSession(true);
  };

  // ---------- screens ----------
  if (!profiles) return <div className="loading">Loading…</div>;

  if (!profile) {
    return (
      <div className="picker">
        <h1>🧩 Little Learner</h1>
        {profiles.length === 0 ? (
          <>
            <p>Welcome! Add your first child to begin.</p>
            <button className="big-btn play" onClick={() => setParentOpen(true)}>➕ Add a child</button>
          </>
        ) : (
          <>
            <h2>Who is learning today?</h2>
            <div className="picker-list">
              {profiles.map((p) => (
                <button key={p.id} className="picker-card" onClick={() => setActiveId(p.id)}>
                  <span className="avatar-big">{p.avatar}</span>
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
            <div className="row center">
              <button className="link" onClick={() => setParentOpen(true)}>⚙ Parents</button>
              {!isTouch() && <button className="link" onClick={() => setPhoneOpen(true)}>📱 Open on a phone</button>}
            </div>
          </>
        )}
        {parentOpen && <ParentArea profiles={profiles} activeId={null} onClose={() => setParentOpen(false)} onProfilesChanged={loadProfiles} />}
        {phoneOpen && (
          <div className="modal-back" onClick={() => setPhoneOpen(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <PhoneLink />
              <button onClick={() => setPhoneOpen(false)}>Close</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const s = profile.settings;
  const stickers = STICKERS.slice(0, Math.floor((rewards?.puzzles.length ?? 0) / 5));

  return (
    <div className="app">
      <header className="topbar">
        <button className="who" onClick={() => { stopSpeaking(); setActiveId(null); }} title="Switch child">
          <span className="avatar">{profile.avatar}</span> {profile.name}
        </button>
        <nav className="modes">
          <button className={mode === "reading" ? "active" : ""} onClick={() => setMode("reading")}>📖 Read &amp; Type</button>
          <button className={mode === "math" ? "active" : ""} onClick={() => setMode("math")}>➕ Math</button>
          {chessOn && <button className={mode === "chess" ? "active" : ""} onClick={() => setMode("chess")}>♟️ Chess</button>}
          {dressUpOn && (
            <button
              className={mode === "dressup" ? "active" : ""}
              disabled={!dressUpOpen}
              title={dressUpOpen ? "Dress Up" : "Finish a reading and a math session to open Dress Up"}
              onClick={() => { setJustUnlocked(false); setMode("dressup"); }}
            >
              {dressUpOpen ? "👗 Dress Up" : <>🔒 Dress Up {dressStatus && <span className="unlock-steps">{dressStatus.readingDone ? "✅" : "⬜"}📖 {dressStatus.mathDone ? "✅" : "⬜"}➕</span>}</>}
            </button>
          )}
        </nav>
        <div className="rewards">
          <span title="Stars">⭐ {rewards?.stars ?? 0}</span>
          <span title="Days in a row">🔥 {rewards?.streak ?? 0}</span>
          <button onClick={() => setGalleryOpen(true)} title="My puzzles">🖼 {rewards?.puzzles.length ?? 0}</button>
          {stickers.length > 0 && <span className="stickers">{stickers.join("")}</span>}
          <button onClick={() => setParentOpen(true)} title="Parents">⚙</button>
        </div>
      </header>

      {justUnlocked && dressUpOpen && mode !== "dressup" && (
        <div className="unlock-toast" role="status">
          <span>🎉 You did your reading and math! Dress Up is open!</span>
          <button className="big-btn play" onClick={() => { setJustUnlocked(false); setMode("dressup"); }}>👗 Play</button>
          <button onClick={() => setJustUnlocked(false)}>Later</button>
        </div>
      )}

      {mode === "chess" && chessOn ? (
        <main className="chess-main">
          <ChessGame key={`${profile.id}:${chessRev}`} profile={profile} paused={parentOpen} onLeave={setMode} onStars={loadRewards} />
        </main>
      ) : mode === "dressup" && dressUpOn ? (
        <main className="dressup-main">
          {dressUpOpen && <DressUpGame key={profile.id} profile={profile} onLeave={setMode} />}
        </main>
      ) : (
      <main className={`split ${narrow ? `mobile show-${mobileView}` : ""}`}>
        <section className="left">
          {mode === "reading" && (
            <div className="story-bar">
              <select
                value={activity?.text?.id ?? ""}
                onChange={(e) => {
                  const t = texts.find((x) => x.id === Number(e.target.value));
                  if (t) start("reading", t);
                }}
              >
                {!activity?.text && <option value="">Choose a story…</option>}
                {texts.map((t) => <option key={t.id} value={t.id}>{t.source === "ai" ? "✨ " : ""}{t.title}</option>)}
              </select>
              <button onClick={() => setStoryOpen(true)}>➕ New story</button>
            </div>
          )}

          {activity?.kind === "reading" && activity.text && !result && (
            <ReadingPanel key={activity.key} text={activity.text.body} settings={s} onPiece={onPiece} onEvent={onEvent} onDone={onDone} />
          )}
          {activity?.kind === "reading" && result && (
            <div className="done-card">
              <div className="huge">🎉</div>
              <h2>You typed the whole story!</h2>
              <p>⭐ {result.stars} perfect words • {Math.round(result.accuracy * 100)}% right</p>
              {!puzzleDone && <p className="muted">Now finish your puzzle! 👉</p>}
              <div className="row center">
                <button className="big-btn" onClick={() => start("reading", activity.text)}>🔁 Again</button>
                <button className="big-btn play" onClick={() => {
                  const i = texts.findIndex((t) => t.id === activity.text?.id);
                  const next = texts[(i + 1) % texts.length];
                  start("reading", next);
                }}>➡ Next story</button>
                <button className="big-btn" onClick={() => setStoryOpen(true)}>✨ New story</button>
              </div>
            </div>
          )}
          {mode === "reading" && !activity?.text && (
            <div className="done-card">
              <p>No stories yet.</p>
              <button className="big-btn play" onClick={() => setStoryOpen(true)}>➕ Get a story</button>
            </div>
          )}
          {activity?.kind === "math" && activity.questions && (
            <MathPanel
              key={activity.key}
              questions={activity.questions}
              settings={s}
              onPiece={onPiece}
              onEvent={onEvent}
              onDone={(r) => onDone(r)}
              onNewSet={() => start("math")}
            />
          )}
        </section>

        <section className="right">
          {activity && activity.pieces > 0 && (
            <PuzzleBoard
              key={activity.key}
              pieceCount={activity.pieces}
              earned={earned}
              imageUrl={imageUrl(activity.imageKey)}
              seed={activity.seed}
              settings={s.puzzle}
              onComplete={onPuzzleComplete}
              onPlaced={setPlaced}
              emptyHint={activity.kind === "math" ? "Get an answer right to win a piece!" : "Finish a word to win a piece!"}
            />
          )}
          {puzzleDone && <Confetti />}
        </section>
      </main>
      )}

      {narrow && activity && (mode === "reading" || mode === "math") && (
        <nav className="mobile-switch">
          <button className={mobileView === "activity" ? "active" : ""} onClick={() => setMobileView("activity")}>
            {mode === "math" ? "➕ Math" : "📖 Story"}
          </button>
          <button className={mobileView === "puzzle" ? "active" : ""} onClick={() => setMobileView("puzzle")}>
            🧩 Puzzle {earned - placed > 0 && <span className="badge pulse">{earned - placed}</span>}
          </button>
        </nav>
      )}

      {storyOpen && (
        <NewStoryDialog
          profile={profile}
          onClose={() => setStoryOpen(false)}
          onReady={async (t) => {
            setStoryOpen(false);
            await loadTexts();
            if (mode !== "reading") setMode("reading");
            start("reading", t);
          }}
        />
      )}
      {galleryOpen && rewards && <Gallery rewards={rewards} name={profile.name} onClose={() => setGalleryOpen(false)} />}
      {parentOpen && (
        <ParentArea
          profiles={profiles}
          activeId={profile.id}
          onClose={() => { setParentOpen(false); setChessRev((n) => n + 1); loadTexts(); }}
          onProfilesChanged={loadProfiles}
        />
      )}
    </div>
  );
}

function NewStoryDialog({ profile, onClose, onReady }: { profile: Profile; onClose: () => void; onReady: (t: TextRow) => void }) {
  const [topic, setTopic] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const gen = async (tricky: boolean) => {
    setBusy(true);
    setErr("");
    try {
      const r = await api.generate(profile.id, { topic: topic || undefined, tricky });
      onReady(r.text);
    } catch (e) {
      setErr(`${(e as Error).message} You can paste a text below instead.`);
    } finally {
      setBusy(false);
    }
  };
  const topics = profile.settings.ai.topics.split(",").map((t) => t.trim()).filter(Boolean);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal story-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>✨ A new story</h2>
        <div className="row wrap">
          <input placeholder="What should it be about? (optional)" value={topic} onChange={(e) => setTopic(e.target.value)} />
        </div>
        <div className="chips">
          {topics.map((t) => <button key={t} className={`chip ${topic === t ? "on" : ""}`} onClick={() => setTopic(t)}>{t}</button>)}
        </div>
        <div className="row">
          <button className="big-btn play" disabled={busy} onClick={() => gen(false)}>{busy ? "Writing…" : "✨ Make a story"}</button>
          <button className="big-btn" disabled={busy} onClick={() => gen(true)} title="Uses the words you missed most recently">🎯 Practice tricky words</button>
        </div>
        {err && <p className="error">{err}</p>}
        <hr />
        <h3>📋 Or paste your own</h3>
        <textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Paste a paragraph here…" />
        <div className="row">
          <button onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!body.trim()} onClick={async () => onReady(await api.addText({ body, profileId: profile.id }))}>Use this text</button>
        </div>
      </div>
    </div>
  );
}

function Gallery({ rewards, name, onClose }: { rewards: Rewards; name: string; onClose: () => void }) {
  const stickers = STICKERS.slice(0, Math.floor(rewards.puzzles.length / 5));
  const toNext = 5 - (rewards.puzzles.length % 5);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal gallery-modal" onClick={(e) => e.stopPropagation()}>
        <h2>🖼 {name}'s puzzles</h2>
        <p>
          Stickers: {stickers.length ? stickers.join(" ") : "none yet"} <span className="muted">— {toNext} more puzzle{toNext > 1 ? "s" : ""} for the next sticker!</span>
        </p>
        {rewards.puzzles.length === 0 && <p className="muted">Finish a puzzle and it will show up here.</p>}
        <div className="gallery">
          {rewards.puzzles.map((p) => (
            <div key={p.id} className="thumb">
              <img src={imageUrl(p.image_key)} alt={p.title ?? ""} />
              <div className="muted">{p.title} • {p.pieces} pieces</div>
            </div>
          ))}
        </div>
        <button onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
