import { useEffect, useState } from "react";
import { api, type AppInfo, type ImageRow, type Profile, type TextRow } from "../lib/api";
import { mathPreset, type MathSlot, type Settings, type Op } from "../lib/settings";
import { generateSet, questionText, slotLabel } from "../lib/mathGen";
import { speak } from "../lib/speech";
import { LESSONS, UNITS, lessonNumber } from "../lib/chess/lessons";
import { SKILLS, type Skill } from "../lib/chess/steps";
import { mastery, nextLesson, type ChessAction, type ChessProgress } from "../lib/chess/progress";
import { OPPONENTS } from "./chess/shared";
import { BUILTIN_IMAGES, builtinSvgUrl } from "../lib/builtinImages";

type Tab = "kids" | "reading" | "math" | "puzzle" | "games" | "chess" | "texts" | "progress" | "phone" | "pin";
const AVATARS = ["🦄", "🐱", "🐶", "🦊", "🐼", "🐸", "🦁", "🐰", "🐧", "🦖", "🐙", "🦋"];

interface Props {
  profiles: Profile[];
  activeId: number | null;
  onClose: () => void;
  onProfilesChanged: () => void;
}

export default function ParentArea({ profiles, activeId, onClose, onProfilesChanged }: Props) {
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<Tab>(profiles.length ? "reading" : "kids");
  const [pid, setPid] = useState<number | null>(activeId ?? profiles[0]?.id ?? null);
  const profile = profiles.find((p) => p.id === pid) ?? null;

  useEffect(() => {
    api.parent().then((r) => setUnlocked(!r.hasPin));
  }, []);

  if (unlocked === null) return null;
  if (!unlocked) {
    return (
      <div className="modal-back">
        <div className="modal pin-box">
          <h2>👨‍👩‍👧 Grown-ups only</h2>
          <p>Enter the parent PIN</p>
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            onKeyDown={async (e) => {
              if (e.key === "Enter") {
                const r = await api.verifyPin(pin);
                if (r.ok) setUnlocked(true);
                else setErr("That PIN is not right.");
              }
            }}
          />
          {err && <p className="error">{err}</p>}
          <div className="row">
            <button onClick={onClose}>Cancel</button>
            <button
              className="primary"
              onClick={async () => {
                const r = await api.verifyPin(pin);
                if (r.ok) setUnlocked(true);
                else setErr("That PIN is not right.");
              }}
            >
              Unlock
            </button>
          </div>
        </div>
      </div>
    );
  }

  const save = async (settings: Settings) => {
    if (!profile) return;
    await api.updateProfile(profile.id, { settings });
    onProfilesChanged();
  };

  return (
    <div className="modal-back">
      <div className="modal parent">
        <header className="parent-head">
          <h2>⚙ Parent area</h2>
          {profiles.length > 0 && (
            <select value={pid ?? ""} onChange={(e) => setPid(Number(e.target.value))}>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>{p.avatar} {p.name} ({p.age})</option>
              ))}
            </select>
          )}
          <button className="close" onClick={onClose}>✕ Close</button>
        </header>
        <nav className="tabs">
          {(
            [
              ["kids", "👧 Kids"],
              ["reading", "📖 Reading"],
              ["math", "➕ Math"],
              ["puzzle", "🧩 Puzzle & pictures"],
              ["games", "🎮 Games"],
              ["chess", "♟️ Chess"],
              ["texts", "📚 Texts"],
              ["progress", "📈 Progress"],
              ["phone", "📱 Phone"],
              ["pin", "🔒 PIN"],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{label}</button>
          ))}
        </nav>
        <div className="parent-body">
          {tab === "kids" && <KidsTab profiles={profiles} onChanged={onProfilesChanged} onSelect={setPid} />}
          {tab !== "kids" && tab !== "texts" && tab !== "pin" && tab !== "puzzle" && !profile && <p>Add a child first.</p>}
          {tab === "reading" && profile && <ReadingTab profile={profile} save={save} />}
          {tab === "math" && profile && <MathTab profile={profile} save={save} />}
          {tab === "puzzle" && <PuzzleTab profile={profile} save={save} />}
          {tab === "games" && profile && <GamesTab profile={profile} save={save} />}
          {tab === "chess" && profile && <ChessTab key={profile.id} profile={profile} save={save} />}
          {tab === "texts" && <TextsTab profile={profile} profiles={profiles} />}
          {tab === "progress" && profile && <ProgressTab profile={profile} />}
          {tab === "phone" && <PhoneLink />}
          {tab === "pin" && <PinTab />}
        </div>
      </div>
    </div>
  );
}

// ---------- shared form bits ----------
function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="field-input">{children}</span>
      {help && <span className="field-help">{help}</span>}
    </label>
  );
}
function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />;
}
function Range({ value, min, max, step = 1, onChange, fmt }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <span className="range">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span>{fmt ? fmt(value) : value}</span>
    </span>
  );
}
function Select<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

function useDraft(profile: Profile, save: (s: Settings) => Promise<void>) {
  const [s, setS] = useState(profile.settings);
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    setS(profile.settings);
    setSaved(true);
  }, [profile.id]);
  const set = (patch: Partial<Settings>) => {
    setS((cur) => ({ ...cur, ...patch }));
    setSaved(false);
  };
  const commit = async () => {
    await save(s);
    setSaved(true);
  };
  const bar = (
    <div className="save-bar">
      <button className="primary" disabled={saved} onClick={commit}>{saved ? "Saved ✓" : "Save changes"}</button>
    </div>
  );
  return { s, set, bar };
}

// ---------- tabs ----------
function KidsTab({ profiles, onChanged, onSelect }: { profiles: Profile[]; onChanged: () => void; onSelect: (id: number) => void }) {
  const [name, setName] = useState("");
  const [age, setAge] = useState(6);
  const [avatar, setAvatar] = useState("🦄");
  return (
    <div>
      <h3>Children</h3>
      <div className="kid-list">
        {profiles.map((p) => (
          <KidRow key={p.id} p={p} onChanged={onChanged} onSelect={onSelect} />
        ))}
      </div>
      <h3>Add a child</h3>
      <div className="row wrap">
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Age"><Range value={age} min={3} max={10} onChange={setAge} /></Field>
      </div>
      <div className="avatars">
        {AVATARS.map((a) => (
          <button key={a} className={a === avatar ? "on" : ""} onClick={() => setAvatar(a)}>{a}</button>
        ))}
      </div>
      <button
        className="primary"
        disabled={!name.trim()}
        onClick={async () => {
          const p = await api.createProfile({ name, age, avatar });
          setName("");
          onChanged();
          onSelect(p.id);
        }}
      >
        Add child
      </button>
      <p className="field-help">Settings start from good defaults for the child's age. You can fine-tune them in the other tabs.</p>
    </div>
  );
}

function KidRow({ p, onChanged, onSelect }: { p: Profile; onChanged: () => void; onSelect: (id: number) => void }) {
  const [name, setName] = useState(p.name);
  const [age, setAge] = useState(p.age);
  const [confirmDel, setConfirmDel] = useState(false);
  return (
    <div className="kid-row">
      <span className="avatar">{p.avatar}</span>
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <Range value={age} min={3} max={10} onChange={setAge} fmt={(v) => `${v} yrs`} />
      <button onClick={async () => { await api.updateProfile(p.id, { name, age }); onChanged(); onSelect(p.id); }}>Save</button>
      <button title="Reset all settings to the defaults for this age" onClick={async () => { await api.updateProfile(p.id, { name, age, resetSettings: true }); onChanged(); }}>Reset settings for age</button>
      {confirmDel ? (
        <>
          <button className="danger" onClick={async () => { await api.deleteProfile(p.id); onChanged(); }}>Delete {p.name} and all progress</button>
          <button onClick={() => setConfirmDel(false)}>Keep</button>
        </>
      ) : (
        <button className="danger-outline" onClick={() => setConfirmDel(true)}>Delete…</button>
      )}
    </div>
  );
}

function ReadingTab({ profile, save }: { profile: Profile; save: (s: Settings) => Promise<void> }) {
  const { s, set, bar } = useDraft(profile, save);
  const [voices, setVoices] = useState<{ name: string; locale: string }[]>([]);
  useEffect(() => {
    api.voices().then(setVoices).catch(() => {});
  }, []);
  const ai = s.ai;
  const setAi = (patch: Partial<Settings["ai"]>) => set({ ai: { ...ai, ...patch } });
  return (
    <div className="grid2">
      <section>
        <h3>Look</h3>
        <Field label="Faded text strength" help="How visible the letters are before they are typed">
          <Range value={s.fadeOpacity} min={0.05} max={0.6} step={0.01} onChange={(v) => set({ fadeOpacity: v })} fmt={(v) => `${Math.round(v * 100)}%`} />
        </Field>
        <Field label="Text size"><Range value={s.fontSize} min={20} max={80} onChange={(v) => set({ fontSize: v })} fmt={(v) => `${v}px`} /></Field>
        <Field label="Font" help="Andika and Lexend are designed for early readers">
          <Select value={s.font} options={[["Andika", "Andika (school letters)"], ["Lexend", "Lexend"], ["Fredoka", "Fredoka (rounded)"]]} onChange={(v) => set({ font: v })} />
        </Field>
        <Field label="Letter spacing"><Range value={s.letterSpacing} min={0} max={0.3} step={0.01} onChange={(v) => set({ letterSpacing: v })} fmt={(v) => `${v.toFixed(2)}em`} /></Field>
        <Field label="On-screen keyboard">
          <Select value={s.keyboard} options={[["highlight", "Show + highlight next key"], ["show", "Show only (highlights on hints)"], ["off", "Hide"]]} onChange={(v) => set({ keyboard: v })} />
        </Field>
        <Field label="Karaoke highlight" help="Light up each word while the story is read"><Toggle value={s.karaoke} onChange={(v) => set({ karaoke: v })} /></Field>

        <h3>Typing rules</h3>
        <Field label="Capital letters" help="Strict: must use Shift. Lenient: accepted in orange with a tip. Ignore: either is fine.">
          <Select value={s.caseMode} options={[["strict", "Strict"], ["lenient", "Lenient"], ["ignore", "Ignore"]]} onChange={(v) => set({ caseMode: v })} />
        </Field>
        <Field label="Punctuation" help="Type: the child types . , ? ! too. Auto: punctuation fills in and its name pops up.">
          <Select value={s.punctuationMode} options={[["type", "Child types it"], ["auto", "Fill in automatically"]]} onChange={(v) => set({ punctuationMode: v })} />
        </Field>
        <Field label="Spaces fill in automatically"><Toggle value={s.autoSpace} onChange={(v) => set({ autoSpace: v })} /></Field>
        <Field label="Hint after this many wrong tries"><Range value={s.hintAfter} min={1} max={6} onChange={(v) => set({ hintAfter: v })} /></Field>
        <Field label="Dictation mode" help="Harder: words are hidden. The child hears each word and spells it.">
          <Toggle value={s.dictation} onChange={(v) => set({ dictation: v })} />
        </Field>
      </section>
      <section>
        <h3>Voice</h3>
        <Field label="Voice" help="'System voice' uses the voice chosen in System Settings → Accessibility → Spoken Content (pick a Siri voice there).">
          <select value={s.voice} onChange={(e) => set({ voice: e.target.value })}>
            <option value="">System voice (Siri if selected)</option>
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.locale})</option>)}
          </select>
        </Field>
        <Field label="Speed"><Range value={s.rate} min={90} max={240} step={5} onChange={(v) => set({ rate: v })} fmt={(v) => `${v} wpm`} /></Field>
        <button onClick={() => speak("Hi there! The cat sat on the mat.", { voice: s.voice, rate: s.rate })}>🔊 Test voice</button>
        <Field label="Say each letter as it's typed">
          <Select value={s.speakLetters} options={[["off", "Off"], ["name", "Say the letter (bee)"]]} onChange={(v) => set({ speakLetters: v })} />
        </Field>
        <Field label="Say each word when finished"><Toggle value={s.speakWord} onChange={(v) => set({ speakWord: v })} /></Field>
        <Field label="Re-read each sentence when finished"><Toggle value={s.rereadSentence} onChange={(v) => set({ rereadSentence: v })} /></Field>

        <h3>AI stories</h3>
        <Field label="Sentences per story"><Range value={ai.sentences} min={1} max={10} onChange={(v) => setAi({ sentences: v })} /></Field>
        <Field label="Longest word (letters)"><Range value={ai.maxWordLength} min={3} max={15} onChange={(v) => setAi({ maxWordLength: v })} /></Field>
        <Field label="Favorite topics" help="Comma separated; one is picked at random">
          <input value={ai.topics} onChange={(e) => setAi({ topics: e.target.value })} />
        </Field>
        <Field label="Sight words to use"><input value={ai.sightWords} onChange={(e) => setAi({ sightWords: e.target.value })} /></Field>
        <Field label="Extra words to practice"><input value={ai.trickyWords} onChange={(e) => setAi({ trickyWords: e.target.value })} /></Field>
        <Field label="Put the child's name in the stories" help="When this is on, the name is sent to the AI service that writes the story."><Toggle value={ai.includeName} onChange={(v) => setAi({ includeName: v })} /></Field>
        <ModelInfo />
      </section>
      {bar}
    </div>
  );
}

function MathTab({ profile, save }: { profile: Profile; save: (s: Settings) => Promise<void> }) {
  const { s, set, bar } = useDraft(profile, save);
  const m = s.math;
  const setM = (patch: Partial<Settings["math"]>) => set({ math: { ...m, ...patch } });
  const setSlot = (i: number, patch: Partial<MathSlot>) => setM({ slots: m.slots.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const total = m.slots.reduce((a, x) => a + x.count, 0);
  const [preview, setPreview] = useState(() => generateSet(m.slots, m.shuffle));
  useEffect(() => setPreview(generateSet(m.slots, m.shuffle)), [m.slots, m.shuffle]);
  return (
    <div>
      <h3>Question mix ({total} questions)</h3>
      <div className="row wrap">
        Presets:
        {[3, 5, 7, 9].map((a) => (
          <button key={a} onClick={() => setM({ slots: mathPreset(a), dotsMode: a <= 4 })}>Age {a}–{a + 1}</button>
        ))}
      </div>
      <table className="slots">
        <thead>
          <tr><th>How many</th><th>Operation</th><th>Numbers</th><th>Biggest number</th><th>Biggest answer</th><th>Where is the “?”</th><th /></tr>
        </thead>
        <tbody>
          {m.slots.map((slot, i) => (
            <tr key={i}>
              <td><input type="number" min={0} max={20} value={slot.count} onChange={(e) => setSlot(i, { count: clampN(e.target.value, 0, 20) })} /></td>
              <td>
                <Select
                  value={slot.ops.join("") as string}
                  options={[["+", "Add +"], ["-", "Subtract −"], ["+-", "Mixed ±"]]}
                  onChange={(v) => setSlot(i, { ops: v.split("") as Op[] })}
                />
              </td>
              <td>
                <Select value={String(slot.operands) as "2" | "3"} options={[["2", "2 numbers"], ["3", "3 numbers"]]} onChange={(v) => setSlot(i, { operands: Number(v) as 2 | 3 })} />
              </td>
              <td><input type="number" min={1} max={9999} value={slot.max} onChange={(e) => setSlot(i, { max: clampN(e.target.value, 1, 9999) })} /></td>
              <td><input type="number" min={1} max={9999} value={slot.resultMax} onChange={(e) => setSlot(i, { resultMax: clampN(e.target.value, 1, 9999) })} /></td>
              <td>
                <Select value={slot.blank} options={[["answer", "Answer (2+3=?)"], ["operand", "A number (2+?=5)"], ["any", "Anywhere (mix)"]]} onChange={(v) => setSlot(i, { blank: v })} />
              </td>
              <td><button className="danger-outline" onClick={() => setM({ slots: m.slots.filter((_, j) => j !== i) })}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button onClick={() => setM({ slots: [...m.slots, { count: 2, ops: ["+"], operands: 2, max: 10, resultMax: 10, blank: "answer" }] })}>+ Add row</button>
      <div className="grid2">
        <section>
          <Field label="Shuffle the order"><Toggle value={m.shuffle} onChange={(v) => setM({ shuffle: v })} /></Field>
          <Field label="Dots mode" help="Always show dot pictures (good for ages 3–5)"><Toggle value={m.dotsMode} onChange={(v) => setM({ dotsMode: v })} /></Field>
          <Field label="Show helper after wrong tries"><Range value={m.helperAfter} min={1} max={5} onChange={(v) => setM({ helperAfter: v })} /></Field>
        </section>
        <section>
          <h4>Preview <button className="small" onClick={() => setPreview(generateSet(m.slots, m.shuffle))}>🎲</button></h4>
          <ol className="preview">
            {preview.map((q, i) => <li key={i}>{questionText(q)} <span className="muted">({q.category})</span></li>)}
          </ol>
          <p className="field-help">{m.slots.map(slotLabel).join(" • ")}</p>
        </section>
      </div>
      {bar}
    </div>
  );
}
const clampN = (v: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(v)) || lo));

function PuzzleTab({ profile, save }: { profile: Profile | null; save: (s: Settings) => Promise<void> }) {
  const [images, setImages] = useState<ImageRow[]>([]);
  const load = () => api.images().then(setImages);
  useEffect(() => {
    load();
  }, []);
  return (
    <div>
      {profile && <PuzzleSettings profile={profile} save={save} />}
      <h3>Your pictures</h3>
      <p className="field-help">Upload family photos or favorite pictures. Each new activity picks a random enabled picture (yours and the built-in ones).</p>
      <input type="file" accept="image/*" multiple onChange={async (e) => { if (e.target.files?.length) { await api.uploadImages(e.target.files); load(); e.target.value = ""; } }} />
      <div className="gallery">
        {images.map((im) => (
          <div key={im.id} className={`thumb ${im.enabled ? "" : "off"}`}>
            <img src={`/images/${im.filename}`} alt={im.name} />
            <div className="row">
              <label><input type="checkbox" checked={!!im.enabled} onChange={async (e) => { await api.setImageEnabled(im.id, e.target.checked); load(); }} /> use</label>
              <button className="small danger-outline" onClick={async () => { await api.deleteImage(im.id); load(); }}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      <h3>Built-in pictures</h3>
      <div className="gallery">
        {BUILTIN_IMAGES.map((b) => (
          <div key={b.id} className="thumb"><img src={builtinSvgUrl(b.id, 1)} alt={b.name} /><div className="muted">{b.name}</div></div>
        ))}
      </div>
    </div>
  );
}

function PuzzleSettings({ profile, save }: { profile: Profile; save: (s: Settings) => Promise<void> }) {
  const { s, set, bar } = useDraft(profile, save);
  const p = s.puzzle;
  const setP = (patch: Partial<Settings["puzzle"]>) => set({ puzzle: { ...p, ...patch } });
  return (
    <section>
      <h3>Puzzle settings</h3>
      <Field label="Piece shape"><Select value={p.shape} options={[["jigsaw", "Jigsaw pieces"], ["square", "Simple squares"]]} onChange={(v) => setP({ shape: v })} /></Field>
      <Field label="Picture hint on the board" help="A faint copy of the picture to help find where pieces go">
        <Range value={p.ghostOpacity} min={0} max={0.6} step={0.01} onChange={(v) => setP({ ghostOpacity: v })} fmt={(v) => (v ? `${Math.round(v * 100)}%` : "off")} />
      </Field>
      <Field label="Snap distance" help="How close a piece must be to snap into place">
        <Range value={p.snapTolerance} min={0.15} max={0.8} step={0.05} onChange={(v) => setP({ snapTolerance: v })} fmt={(v) => (v > 0.5 ? "very easy" : v > 0.35 ? "easy" : v > 0.22 ? "medium" : "precise")} />
      </Field>
      {bar}
    </section>
  );
}

function GamesTab({ profile, save }: { profile: Profile; save: (s: Settings) => Promise<void> }) {
  const { s, set, bar } = useDraft(profile, save);
  const g = s.games;
  const setG = (patch: Partial<Settings["games"]>) => set({ games: { ...g, ...patch } });
  return (
    <section className="narrow">
      <h3>Games</h3>
      <Field label="👗 Dress Up" help="Show the Dress Up game to this child. When it is off, the button is hidden and the game cannot be opened. Saved looks are kept.">
        <Toggle value={g.dressUp} onChange={(v) => setG({ dressUp: v })} />
      </Field>
      {g.dressUp && (
        <Field label="🔒 Unlock after learning" help="Keep Dress Up locked each day until this child finishes one reading and one math session. When this is off, Dress Up is always open.">
          <Toggle value={g.unlockAfterLearning} onChange={(v) => setG({ unlockAfterLearning: v })} />
        </Field>
      )}
      <Field label="Daily time limit" help="Dress Up minutes per day. When time is up, it suggests reading or math instead.">
        <Range value={g.dailyMinutes} min={0} max={60} step={5} onChange={(v) => setG({ dailyMinutes: v })} fmt={(v) => (v ? `${v} min` : "no limit")} />
      </Field>
      <p className="field-help">Dress Up time shows in 📈 Progress but does not count toward stars, minutes learned or the day streak.</p>
      {bar}
    </section>
  );
}

function ChessTab({ profile, save }: { profile: Profile; save: (s: Settings) => Promise<void> }) {
  const { s, set, bar } = useDraft(profile, save);
  const c = s.chess;
  const setC = (patch: Partial<Settings["chess"]>) => set({ chess: { ...c, ...patch } });
  return (
    <div className="grid2">
      <section>
        <h3>Chess</h3>
        <Field label="♟️ Show Chess" help="When it is off, the button is hidden and chess cannot be opened. Progress is kept.">
          <Toggle value={c.enabled} onChange={(v) => setC({ enabled: v })} />
        </Field>
        <Field label="🔒 Unlock after learning" help="Keep chess locked each day until this child finishes one reading and one math session.">
          <Toggle value={c.unlockAfterLearning} onChange={(v) => setC({ unlockAfterLearning: v })} />
        </Field>
        <Field label="Daily time limit" help="Chess minutes per day. The child's place is saved when time is up.">
          <Range value={c.dailyMinutes} min={0} max={90} step={5} onChange={(v) => setC({ dailyMinutes: v })} fmt={(v) => (v ? `${v} min` : "no limit")} />
        </Field>
        <Field label="Read everything aloud" help="Uses the voice and speed from the Reading tab. The child can also mute with 🔊 on the chess screen.">
          <Toggle value={c.voice} onChange={(v) => setC({ voice: v })} />
        </Field>
        <Field label="Sound effects"><Toggle value={c.sounds} onChange={(v) => setC({ sounds: v })} /></Field>

        <h3>Lessons and practice</h3>
        <Field label="Lesson order" help="Free: any lesson can be opened. In order: a lesson opens when the ones before it are done.">
          <Select value={c.order} options={[["free", "Free choice"], ["guided", "In order"]]} onChange={(v) => setC({ order: v })} />
        </Field>
        <Field label="Questions per practice"><Range value={c.practiceQuestions} min={3} max={15} onChange={(v) => setC({ practiceQuestions: v })} /></Field>
        <Field label="Needed to pass a practice" help="Answers that are right on the first try. Below this, Olive suggests which lesson to repeat.">
          <Range value={c.passMark} min={30} max={100} step={5} onChange={(v) => setC({ passMark: v })} fmt={(v) => `${v}%`} />
        </Field>
        <Field label="Show the answer after" help="Wrong tries before the arrow appears. The child can also tap 💡 Hint."><Range value={c.hintAfter} min={1} max={6} onChange={(v) => setC({ hintAfter: v })} fmt={(v) => `${v} ${v === 1 ? "try" : "tries"}`} /></Field>
      </section>
      <section>
        <h3>Board</h3>
        <Field label="Show where a piece can go"><Toggle value={c.showMoves} onChange={(v) => setC({ showMoves: v })} /></Field>
        <Field label="Letters and numbers"><Toggle value={c.coordinates} onChange={(v) => setC({ coordinates: v })} /></Field>

        <h3>Real games</h3>
        <Field label="Only after the checkmate lesson" help="Keeps “Play a game” locked until the child knows how to win."><Toggle value={c.gamesAfterLessons} onChange={(v) => setC({ gamesAfterLessons: v })} /></Field>
        <Field label="Opponent" help="Automatic starts easy, goes up after two wins in a row and down after two losses.">
          <Select
            value={c.opponent}
            options={[["choose", "Child chooses"], ["auto", "Automatic"], ...([1, 2, 3, 4] as const).map((l) => [String(l) as "1", `${OPPONENTS[l].icon} ${OPPONENTS[l].name}`] as ["1", string])]}
            onChange={(v) => setC({ opponent: v })}
          />
        </Field>
        <Field label="Warn about pieces in danger"><Toggle value={c.warnThreats} onChange={(v) => setC({ warnThreats: v })} /></Field>
        <Field label="Ask before a big mistake" help="“Wait! If you do that, the bishop can take your queen.” The child can still play it."><Toggle value={c.warnBlunders} onChange={(v) => setC({ warnBlunders: v })} /></Field>
        <Field label="Allow taking moves back"><Toggle value={c.undo} onChange={(v) => setC({ undo: v })} /></Field>
      </section>
      {bar}
      <ChessReport profile={profile} />
    </div>
  );
}

/** Lesson, skill and game results, plus the starting point and reset. These act at once, without "Save changes". */
function ChessReport({ profile }: { profile: Profile }) {
  const [p, setP] = useState<ChessProgress | null>(null);
  const [start, setStart] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState("");
  const show = (x: ChessProgress) => {
    setP(x);
    setStart(nextLesson(x) ?? LESSONS[0].id);
  };
  useEffect(() => {
    api.chess(profile.id).then((r) => show(r.progress)).catch((e) => setMsg((e as Error).message));
  }, [profile.id]);
  const act = async (a: ChessAction, done: string) => {
    try {
      show(await api.chessAction(profile.id, a));
      setMsg(done);
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  if (!p) return <p>{msg || "Loading…"}</p>;
  const next = nextLesson(p);
  const skills = (Object.keys(SKILLS) as Skill[]).filter((k) => p.skills[k]);
  const played = ([1, 2, 3, 4] as const).map((l) => ({ l, g: p.games.filter((x) => x.level === l) })).filter((x) => x.g.length);
  return (
    <>
      <section>
        <h3>{profile.name}'s lessons</h3>
        <p>{LESSONS.filter((l) => p.lessons[l.id]?.done).length} of {LESSONS.length} done. {next ? <>Next: <b>{lessonNumber(next)}. {LESSONS[lessonNumber(next) - 1].title}</b></> : "All finished! 🎉"}</p>
        <Field label="Starting lesson" help="Lessons before it are marked as known. Use this when the child already knows some chess, or to go back.">
          <span className="row">
            <select value={start} onChange={(e) => setStart(e.target.value)}>
              {UNITS.map((u) => (
                <optgroup key={u.title} label={u.title}>
                  {u.lessons.map((l) => <option key={l.id} value={l.id}>{lessonNumber(l.id)}. {l.title}</option>)}
                </optgroup>
              ))}
            </select>
            <button onClick={() => act({ type: "startAt", lesson: start }, "Starting lesson set.")}>Set</button>
          </span>
        </Field>
        <details>
          <summary>All lessons</summary>
          <table className="simple">
            <tbody>
              {LESSONS.map((l, i) => {
                const x = p.lessons[l.id];
                return <tr key={l.id}><td>{i + 1}</td><td>{l.icon} {l.title}<div className="muted">{l.about}</div></td><td>{x?.skipped ? "known" : x?.done ? "⭐".repeat(x.stars) || "done" : x ? "started" : "–"}</td></tr>;
              })}
            </tbody>
          </table>
        </details>
        {confirm ? (
          <div className="row wrap">
            <button className="danger" onClick={() => { setConfirm(false); act({ type: "reset" }, "Chess progress was reset."); }}>Erase {profile.name}'s chess progress</button>
            <button onClick={() => setConfirm(false)}>Keep</button>
          </div>
        ) : (
          <button className="danger-outline" onClick={() => setConfirm(true)}>Reset chess progress…</button>
        )}
        {msg && <p role="status">{msg}</p>}
      </section>
      <section>
        <h3>Practice results</h3>
        {!skills.length && <p className="muted">Results show here after the first practice.</p>}
        <div className="chips">
          {skills.sort((a, b) => mastery(p.skills[a])! - mastery(p.skills[b])!).map((k) => {
            const m = mastery(p.skills[k])!;
            return <span key={k} className="chip">{m >= 0.8 ? "🟢" : m >= 0.5 ? "🟡" : "🔴"} {SKILLS[k]} <small>{Math.round(m * 100)}% lately</small></span>;
          })}
        </div>
        <h3>Games</h3>
        {!played.length && <p className="muted">No finished games yet.</p>}
        {played.length > 0 && (
          <table className="simple">
            <thead><tr><th>Opponent</th><th>Won</th><th>Draw</th><th>Lost</th></tr></thead>
            <tbody>
              {played.map(({ l, g }) => <tr key={l}><td>{OPPONENTS[l].icon} {OPPONENTS[l].name}</td>{(["win", "draw", "loss"] as const).map((r) => <td key={r}>{g.filter((x) => x.result === r).length}</td>)}</tr>)}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

function TextsTab({ profile, profiles }: { profile: Profile | null; profiles: Profile[] }) {
  const [texts, setTexts] = useState<TextRow[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [forKid, setForKid] = useState<number | "">("");
  const [editing, setEditing] = useState<number | null>(null);
  const load = () => api.texts().then(setTexts);
  useEffect(() => {
    load();
  }, []);
  const name = (id: number | null) => (id ? profiles.find((p) => p.id === id)?.name ?? "?" : "Everyone");
  return (
    <div className="grid2">
      <section>
        {profiles.length > 0 && <AiGenerator profiles={profiles} defaultId={profile?.id ?? profiles[0].id} onAdded={load} />}
        <h3>{editing ? "Edit text" : "Add a text"}</h3>
        <input placeholder="Title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea rows={8} placeholder="Paste or type a paragraph…" value={body} onChange={(e) => setBody(e.target.value)} />
        <Field label="For">
          <select value={forKid} onChange={(e) => setForKid(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Everyone</option>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <div className="row">
          <button
            className="primary"
            disabled={!body.trim()}
            onClick={async () => {
              if (editing) await api.updateText(editing, { title: title || body.slice(0, 30), body, profileId: forKid || null });
              else await api.addText({ title, body, profileId: forKid || null });
              setTitle(""); setBody(""); setEditing(null);
              load();
            }}
          >
            {editing ? "Save" : "Add"}
          </button>
          {editing && <button onClick={() => { setEditing(null); setTitle(""); setBody(""); }}>Cancel</button>}
          <button disabled={!body.trim()} onClick={() => speak(body, { voice: profile?.settings.voice, rate: profile?.settings.rate })}>🔊 Preview</button>
        </div>
      </section>
      <section>
        <h3>Library ({texts.length})</h3>
        <div className="text-list">
          {texts.map((t) => (
            <div key={t.id} className="text-item">
              <div>
                <b>{t.title}</b> <span className="muted">{t.source === "ai" ? "✨ AI" : "📋"} • {name(t.profile_id)}</span>
                <div className="muted clamp">{t.body}</div>
              </div>
              <div className="row">
                <button className="small" onClick={() => { setEditing(t.id); setTitle(t.title); setBody(t.body); setForKid(t.profile_id ?? ""); }}>Edit</button>
                <button className="small danger-outline" onClick={async () => { await api.deleteText(t.id); load(); }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function ProgressTab({ profile }: { profile: Profile }) {
  const [st, setSt] = useState<any>(null);
  useEffect(() => {
    api.stats(profile.id).then(setSt);
  }, [profile.id]);
  if (!st) return <p>Loading…</p>;
  const maxMin = Math.max(1, ...st.perDay.map((d: any) => d.minutes));
  return (
    <div>
      <div className="stat-tiles">
        <div className="tile"><b>{st.totals.sessions}</b><span>activities</span></div>
        <div className="tile"><b>{st.totals.minutes}</b><span>minutes</span></div>
        <div className="tile"><b>⭐ {st.totals.stars}</b><span>stars</span></div>
        <div className="tile"><b>🧩 {st.totals.puzzles}</b><span>puzzles</span></div>
        <div className="tile"><b>🔥 {st.streak}</b><span>day streak</span></div>
        {st.totals.dressupMinutes > 0 && <div className="tile"><b>👗 {st.totals.dressupMinutes}</b><span>Dress Up minutes</span></div>}
        {st.totals.chessMinutes > 0 && <div className="tile"><b>♟️ {st.totals.chessMinutes}</b><span>chess minutes</span></div>}
      </div>
      <div className="grid2">
        <section>
          <h3>Last 30 days</h3>
          {st.perDay.length === 0 && <p className="muted">No finished activities yet.</p>}
          <div className="bars">
            {st.perDay.map((d: any) => (
              <div key={d.day} className="bar-row">
                <span className="muted">{d.day.slice(5)}</span>
                <div className="bar-bg"><div className="bar-fg" style={{ width: `${(d.minutes / maxMin) * 100}%` }} /></div>
                <span>{d.minutes}m</span>
                <span className="muted">{d.reading != null ? `📖${d.reading}%` : ""} {d.math != null ? `➕${d.math}%` : ""} {d.dressup > 0 ? `👗${d.dressup}m` : ""} {d.chess > 0 ? `♟️${d.chess}m` : ""}</span>
              </div>
            ))}
          </div>
          <h3>Math by type</h3>
          <table className="simple">
            <thead><tr><th>Type</th><th>Right</th><th>Wrong tries</th></tr></thead>
            <tbody>
              {st.math.map((r: any) => <tr key={r.category}><td>{r.category}</td><td>{r.ok}</td><td>{r.wrong}</td></tr>)}
            </tbody>
          </table>
        </section>
        <section>
          <h3>Tricky letters</h3>
          <div className="chips">
            {st.letters.map((l: any) => (
              <span key={l.letter} className="chip">{l.letter === " " ? "space" : l.letter} <small>{Math.round((l.errors / (l.ok + l.errors)) * 100)}% missed</small></span>
            ))}
          </div>
          <h3>Mix-ups (expected → typed)</h3>
          <div className="chips">
            {st.confusions.map((c: any, i: number) => (
              <span key={i} className="chip">{c.expected} → {c.typed} <small>×{c.n}</small></span>
            ))}
          </div>
          <h3>Tricky words</h3>
          <div className="chips">
            {st.words.map((w: any) => <span key={w.word} className="chip">{w.word} <small>×{w.n}</small></span>)}
          </div>
          <p className="field-help">“✨ Practice tricky words” on the reading screen makes a story out of these words.</p>
        </section>
      </div>
    </div>
  );
}

function PinTab() {
  const [hasPin, setHasPin] = useState(false);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    api.parent().then((r) => setHasPin(r.hasPin));
  }, []);
  return (
    <div className="narrow">
      <h3>Parent PIN</h3>
      <p className="field-help">Stops little fingers from changing settings. {hasPin ? "A PIN is set." : "No PIN is set yet."}</p>
      {hasPin && <Field label="Current PIN"><input type="password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>}
      <Field label="New PIN (leave empty to remove)"><input type="password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      <button
        className="primary"
        onClick={async () => {
          try {
            await api.setPin(cur, next);
            setMsg(next ? "PIN saved." : "PIN removed.");
            setHasPin(!!next);
            setCur(""); setNext("");
          } catch (e) {
            setMsg((e as Error).message);
          }
        }}
      >
        Save PIN
      </button>
      {msg && <p>{msg}</p>}
    </div>
  );
}

function useInfo() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  useEffect(() => {
    api.info().then(setInfo).catch(() => {});
  }, []);
  return info;
}

function ModelInfo() {
  const info = useInfo();
  if (!info) return null;
  return (
    <Field label="Claude model" help="Choose the model in the .env file by setting one MODEL_...=True, then restart run.sh.">
      <span>
        <code>{info.model}</code> {info.aiReady ? "" : <span className="error"> (no API key in .env, so AI stories are off)</span>}
      </span>
    </Field>
  );
}

/** QR code + links for opening the app on a phone or tablet on the same Wi-Fi. */
export function PhoneLink() {
  const info = useInfo();
  if (!info) return <p>Loading…</p>;
  if (!info.lan) return <p>Phone access is turned off. Set <code>LAN_ACCESS=True</code> in <code>.env</code> and restart.</p>;
  if (!info.urls.length) return <p>This Mac isn't connected to a Wi-Fi network right now, so there is no phone link.</p>;
  return (
    <div className="phone-link">
      <div className="qr" dangerouslySetInnerHTML={{ __html: info.qrSvg ?? "" }} />
      <div>
        <h3>Open on a phone or tablet</h3>
        <ol>
          <li>Connect the phone to the <b>same Wi-Fi</b> as this Mac.</li>
          <li>Point the phone camera at the QR code, or type this address:</li>
        </ol>
        <p className="big-url">{info.urls[0]}</p>
        {info.bonjour && <p className="muted">On iPhone this one also works: {info.bonjour}</p>}
        {info.urls.length > 1 && <p className="muted">Other addresses: {info.urls.slice(1).join(", ")}</p>}
        <p className="field-help">
          Speech comes from this Mac's voices and plays on the phone. If the phone can't connect, check that macOS asked
          to allow incoming connections for “node” and that you clicked Allow (System Settings → Network → Firewall).
        </p>
      </div>
    </div>
  );
}

/** Generate new stories with Claude for a chosen child (uses that child's age and AI story settings). */
function AiGenerator({ profiles, defaultId, onAdded }: { profiles: Profile[]; defaultId: number; onAdded: () => void }) {
  const info = useInfo();
  const [kid, setKid] = useState(defaultId);
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(3);
  const [tricky, setTricky] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const child = profiles.find((p) => p.id === kid) ?? profiles[0];

  const run = async () => {
    setMsg(null);
    let made = 0;
    try {
      for (let i = 0; i < count; i++) {
        setBusy(`Writing story ${i + 1} of ${count}…`);
        await api.generate(child.id, { topic: topic.trim() || undefined, tricky });
        made++;
        onAdded();
      }
      setMsg({ ok: true, text: `Added ${made} new stor${made === 1 ? "y" : "ies"} for ${child.name}. They're in the list and in the story menu.` });
    } catch (e) {
      setMsg({ ok: false, text: `${made ? `Added ${made}, then stopped: ` : ""}${(e as Error).message}` });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="ai-gen">
      <h3>✨ Generate new stories with AI</h3>
      {info && !info.aiReady ? (
        <p className="error">Add ANTHROPIC_API_KEY to the .env file and restart run.sh to use this.</p>
      ) : (
        <>
          <Field label="For">
            <select value={kid} onChange={(e) => setKid(Number(e.target.value))}>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name} (age {p.age})</option>)}
            </select>
          </Field>
          <Field label="Topic" help={`Leave empty to pick from ${child.name}'s topics (Reading tab → AI stories)`}>
            <input placeholder="e.g. a puppy at the beach" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </Field>
          <Field label="How many"><Range value={count} min={1} max={5} onChange={setCount} /></Field>
          <Field label="Use tricky words" help="Build the stories from the words the child missed most recently">
            <Toggle value={tricky} onChange={setTricky} />
          </Field>
          <div className="row">
            <button className="primary" disabled={!!busy} onClick={run}>{busy ?? `✨ Generate ${count} stor${count === 1 ? "y" : "ies"}`}</button>
            {info && <span className="muted">Model: {info.model}</span>}
          </div>
          {msg && <p className={msg.ok ? "ok-msg" : "error"}>{msg.text}</p>}
        </>
      )}
      <hr />
    </div>
  );
}
