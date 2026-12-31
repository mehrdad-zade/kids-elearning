import type { Settings } from "../../lib/settings";
import type { Level } from "../../lib/chess/engine";

/** What every chess screen needs from the outside. */
export interface ChessEnv {
  cfg: Settings["chess"];
  theme: string;
  name: string;
  /** Read aloud unless muted. Resolves when finished (at once when muted). */
  talk: (text: string) => Promise<void>;
  /** Get speech ready ahead of time. */
  warm: (texts: string[]) => void;
}

export const OPPONENTS: Record<Level, { icon: string; name: string; about: string }> = {
  1: { icon: "🐌", name: "Sammy the snail", about: "Just learning. Makes lots of silly moves." },
  2: { icon: "🐰", name: "Benny the bunny", about: "Quick, but forgets to look." },
  3: { icon: "🦊", name: "Foxy the fox", about: "Takes everything you leave alone." },
  4: { icon: "🐉", name: "Drago the dragon", about: "Thinks ahead. A real challenge!" },
};

export function Bubble({ who = "🦉", text, note, tone, onRepeat }: { who?: string; text: string; note?: string; tone?: "good" | "bad"; onRepeat?: () => void }) {
  return (
    <div className="coach">
      <button className="coach-face" onClick={onRepeat} title="Say it again" aria-label="Say it again">{who}<span aria-hidden>🔊</span></button>
      <div className="bubble" aria-live="polite">
        <p>{text}</p>
        {note && <p className={`note ${tone ?? ""}`}>{note}</p>}
      </div>
    </div>
  );
}
