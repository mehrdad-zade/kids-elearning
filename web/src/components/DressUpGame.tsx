import { useEffect, useMemo, useRef, useState } from "react";
import { api, type Outfit, type Profile } from "../lib/api";
import {
  ITEMS, TABS, SKIN_TONES, EYE_COLORS, LIP_COLORS, palette, wear, defaultLook, characterLook, randomLook, sanitizeLook, renderDoll, renderItemThumb, svgUrl, itemById,
  type Item, type Look, type Slot,
} from "../lib/wardrobe";
import { CHARACTERS, characterById, type Character } from "../lib/characters";
import { speak, stopSpeaking } from "../lib/speech";
import { sfx } from "../lib/sounds";

const PRAISE = ["Beautiful!", "So pretty!", "I love it!", "Gorgeous!", "What a great choice!", "Fabulous!"];
const lsKey = (id: number) => `dressup:${id}`;

function loadLook(profileId: number): Look {
  try {
    return sanitizeLook(JSON.parse(localStorage.getItem(lsKey(profileId)) ?? "null")) ?? defaultLook();
  } catch {
    return defaultLook();
  }
}

interface Props {
  profile: Profile;
  /** Called when the daily time limit runs out and the child picks something else. */
  onLeave: (mode: "reading" | "math") => void;
}

export default function DressUpGame({ profile, onLeave }: Props) {
  const [look, setLook] = useState<Look>(() => loadLook(profile.id));
  const [tab, setTab] = useState("dolls");
  const [colorSlot, setColorSlot] = useState<Slot | null>(null);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [editing, setEditing] = useState<Outfit | null>(null);
  const [flash, setFlash] = useState(0);
  const [msg, setMsg] = useState("");
  const [timeLeft, setTimeLeft] = useState<number | null>(null); // ms, null = no limit
  const limitMs = profile.settings.games.dailyMinutes * 60000;
  const voice = { voice: profile.settings.voice, rate: profile.settings.rate };

  useEffect(() => {
    try {
      localStorage.setItem(lsKey(profile.id), JSON.stringify(look));
    } catch {
      /* ignore */
    }
  }, [look, profile.id]);

  useEffect(() => {
    api.outfits(profile.id).then(setOutfits).catch(() => {});
  }, [profile.id]);

  // Track play time as a session, so parents see it and the daily limit works across devices.
  const session = useRef<{ id: number; started: number } | null>(null);
  useEffect(() => {
    let alive = true;
    let msBefore = 0;
    const save = () => {
      const s = session.current;
      if (s) api.finishSession(s.id, { accuracy: null, durationMs: Date.now() - s.started, piecesEarned: 0, completedPuzzle: false, stars: 0 }).catch(() => {});
    };
    Promise.all([api.startSession({ profileId: profile.id, kind: "dressup" }), api.dressUp(profile.id)])
      .then(([{ id }, info]) => {
        if (!alive) {
          api.finishSession(id, { accuracy: null, durationMs: 0, piecesEarned: 0, completedPuzzle: false, stars: 0 }).catch(() => {});
          return;
        }
        msBefore = info.msToday;
        session.current = { id, started: Date.now() };
      })
      .catch(() => {});
    const tick = window.setInterval(() => {
      const s = session.current;
      if (limitMs > 0) setTimeLeft(Math.max(0, limitMs - msBefore - (s ? Date.now() - s.started : 0)));
      else setTimeLeft(null);
    }, 1000);
    const heartbeat = window.setInterval(save, 20000);
    window.addEventListener("pagehide", save);
    return () => {
      alive = false;
      clearInterval(tick);
      clearInterval(heartbeat);
      window.removeEventListener("pagehide", save);
      save();
      session.current = null;
    };
  }, [profile.id, limitMs]);

  const timeUp = timeLeft !== null && timeLeft <= 0;
  useEffect(() => {
    if (timeUp) {
      stopSpeaking();
      speak(`Dress up time is finished for today, ${profile.name}. Let's read a story!`, voice);
      setGalleryOpen(false);
    }
  }, [timeUp]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = (item: Item) => {
    const wasOn = look.items[item.slot]?.id === item.id;
    setLook((l) => wear(l, item));
    if (wasOn) {
      sfx.whoosh();
      setColorSlot(null);
      return;
    }
    sfx.ding();
    setFlash((n) => n + 1);
    setColorSlot(item.colorable === false ? null : item.slot);
    stopSpeaking();
    speak(Math.random() < 0.5 ? `${item.name}! ${PRAISE[Math.floor(Math.random() * PRAISE.length)]}` : item.name, voice);
  };
  const recolor = (color: string) => {
    const w = colorSlot && look.items[colorSlot];
    const item = w && itemById(w.id);
    if (!item) return;
    sfx.tick();
    setLook((l) => wear(l, item, color));
  };
  const surprise = () => {
    sfx.whoosh();
    setFlash((n) => n + 1);
    setColorSlot(null);
    setLook((l) => randomLook(Math.random, l));
    speak("Ta-da!", voice);
  };
  const reset = () => {
    sfx.whoosh();
    setColorSlot(null);
    setEditing(null);
    setLook((l) => ({ ...characterLook(characterById(l.character)), skin: l.skin, eyes: l.eyes, lips: l.lips }));
  };
  const pickCharacter = (ch: Character) => {
    sfx.ding();
    setFlash((n) => n + 1);
    setColorSlot(null);
    setEditing(null);
    setLook((l) => characterLook(ch, l.items.background));
    stopSpeaking();
    speak(`Hi! I'm ${ch.name}!`, voice);
  };
  const save = async (asNew: boolean) => {
    try {
      const o = editing && !asNew ? await api.updateOutfit(editing.id, { look }) : await api.saveOutfit(profile.id, { look });
      setOutfits((list) => [o, ...list.filter((x) => x.id !== o.id)]);
      setEditing(o);
      sfx.fanfare();
      setFlash((n) => n + 1);
      setMsg(`Saved “${o.name}”! 📸`);
      speak(`Saved! You look wonderful.`, voice);
    } catch (e) {
      setMsg((e as Error).message);
    }
    window.setTimeout(() => setMsg(""), 2500);
  };

  const stageUrl = useMemo(() => svgUrl(renderDoll(look)), [look]);
  const current = TABS.find((t) => t.key === tab);
  // Only offer colors for the item just picked, while its tab is open.
  const colorItem = colorSlot && current?.slots.includes(colorSlot) ? itemById(look.items[colorSlot]?.id ?? "") : undefined;

  if (timeUp) {
    return (
      <div className="dressup">
        <div className="done-card">
          <div className="huge">⏰</div>
          <h2>Dress Up time is done for today!</h2>
          <p className="muted">Your looks are saved. Come back tomorrow! 👗</p>
          <div className="row center">
            <button className="big-btn play" onClick={() => onLeave("reading")}>📖 Read a story</button>
            <button className="big-btn" onClick={() => onLeave("math")}>➕ Do some math</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dressup">
      <section className="stage">
        <img key={flash} className={flash ? "doll pop" : "doll"} src={stageUrl} alt={characterById(look.character).name} draggable={false} />
        {msg && <div className="stage-msg">{msg}</div>}
        {timeLeft !== null && <div className="time-left" title="Dress Up time left today">⏳ {Math.ceil(timeLeft / 60000)} min</div>}
        <div className="stage-actions">
          <button className="big-btn" onClick={surprise}>🎲 Surprise me</button>
          <button className="big-btn" onClick={reset}>↺ Start over</button>
          <button className="big-btn play" onClick={() => save(false)}>{editing ? "💾 Save" : "📸 Save look"}</button>
          {editing && <button className="big-btn" onClick={() => save(true)}>📸 Save as new</button>}
          <button className="big-btn" onClick={() => setGalleryOpen(true)}>🖼 My looks {outfits.length > 0 && `(${outfits.length})`}</button>
        </div>
      </section>

      <section className="wardrobe">
        <nav className="wardrobe-tabs">
          <button className={tab === "dolls" ? "active" : ""} onClick={() => setTab("dolls")}>👧 Dolls</button>
          {TABS.map((t) => (
            <button key={t.key} className={tab === t.key ? "active" : ""} onClick={() => setTab(t.key)}>{t.label}</button>
          ))}
          <button className={tab === "me" ? "active" : ""} onClick={() => setTab("me")}>🙂 Me</button>
        </nav>

        {colorItem && colorItem.colorable !== false && (
          <div className="swatches" aria-label={`Colors for ${colorItem.name}`}>
            <span className="muted">🎨 {colorItem.name}</span>
            {palette(colorItem).map((c) => (
              <button key={c} className={`swatch ${look.items[colorSlot!]?.color === c ? "on" : ""}`} style={{ background: c }} onClick={() => recolor(c)} aria-label={c} />
            ))}
          </div>
        )}

        {tab === "dolls" ? (
          <CharacterGrid current={look.character} onPick={pickCharacter} />
        ) : tab === "me" ? (
          <div className="me-tab">
            <h3>Skin</h3>
            <div className="swatches">
              {SKIN_TONES.map((c) => (
                <button key={c} className={`swatch big ${look.skin === c ? "on" : ""}`} style={{ background: c }} onClick={() => { sfx.tick(); setLook((l) => ({ ...l, skin: c })); }} aria-label={`skin ${c}`} />
              ))}
            </div>
            <h3>Eyes</h3>
            <div className="swatches">
              {EYE_COLORS.map((c) => (
                <button key={c} className={`swatch big ${look.eyes === c ? "on" : ""}`} style={{ background: c }} onClick={() => { sfx.tick(); setLook((l) => ({ ...l, eyes: c })); }} aria-label={`eyes ${c}`} />
              ))}
            </div>
            <h3>Lipstick</h3>
            <div className="swatches">
              {LIP_COLORS.map((c) => (
                <button key={c} className={`swatch big ${look.lips === c ? "on" : ""}`} style={{ background: c }} onClick={() => { sfx.tick(); setLook((l) => ({ ...l, lips: c })); }} aria-label={`lipstick ${c}`} />
              ))}
            </div>
          </div>
        ) : (
          <ItemGrid look={look} slots={current?.slots ?? []} onPick={put} />
        )}
      </section>

      {galleryOpen && (
        <div className="modal-back" onClick={() => setGalleryOpen(false)}>
          <div className="modal gallery-modal" onClick={(e) => e.stopPropagation()}>
            <h2>🖼 {profile.name}'s looks</h2>
            {outfits.length === 0 && <p className="muted">Tap 📸 Save look and your looks will show up here.</p>}
            <div className="gallery looks">
              {outfits.map((o) => o.look && (
                <div key={o.id} className="thumb">
                  <button className="look-open" onClick={() => { setLook({ ...o.look!, items: o.look!.items }); setEditing(o); setColorSlot(null); setGalleryOpen(false); sfx.ding(); }}>
                    <img src={svgUrl(renderDoll(o.look))} alt={o.name} />
                  </button>
                  <div className="row">
                    <span className="muted">{o.name}</span>
                    <button className="small danger-outline" onClick={async () => {
                      await api.deleteOutfit(o.id).catch(() => {});
                      setOutfits((list) => list.filter((x) => x.id !== o.id));
                      if (editing?.id === o.id) setEditing(null);
                    }}>🗑</button>
                  </div>
                </div>
              ))}
            </div>
            <button onClick={() => setGalleryOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

function CharacterGrid({ current, onPick }: { current: string; onPick: (c: Character) => void }) {
  const dolls = useMemo(() => CHARACTERS.map((ch) => ({ ch, url: svgUrl(renderDoll(characterLook(ch), { viewBox: "50 10 300 620" })) })), []);
  return (
    <div className="item-grid dolls">
      {dolls.map(({ ch, url }) => (
        <button key={ch.id} className={`item ${current === ch.id ? "on" : ""}`} onClick={() => onPick(ch)}>
          <img src={url} alt="" draggable={false} />
          <span>{ch.name}</span>
          {current === ch.id && <span className="check">✓</span>}
        </button>
      ))}
    </div>
  );
}

function ItemGrid({ look, slots, onPick }: { look: Look; slots: Slot[]; onPick: (i: Item) => void }) {
  // Thumbnails only depend on the character, skin and eyes, plus the color worn in the same slot.
  const key = `${look.character}${look.skin}${look.eyes}${slots.map((s) => `${look.items[s]?.id}${look.items[s]?.color}`).join()}`;
  const thumbs = useMemo(
    () => ITEMS.filter((i) => slots.includes(i.slot)).map((i) => ({ item: i, url: svgUrl(renderItemThumb(i, look)) })),
    [key, slots.join()], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <div className="item-grid">
      {thumbs.map(({ item, url }) => {
        const on = look.items[item.slot]?.id === item.id;
        return (
          <button key={item.id} className={`item ${on ? "on" : ""}`} onClick={() => onPick(item)} title={item.name}>
            <img src={url} alt="" draggable={false} />
            <span>{item.name}</span>
            {on && <span className="check">✓</span>}
          </button>
        );
      })}
    </div>
  );
}
