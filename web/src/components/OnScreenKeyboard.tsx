import { useState } from "react";

const ROWS: { keys: string[]; shifted: string[] }[] = [
  { keys: "1234567890-".split(""), shifted: '!@#$%^&*()_'.split("") },
  { keys: "qwertyuiop".split(""), shifted: "QWERTYUIOP".split("") },
  { keys: "asdfghjkl;'".split(""), shifted: 'ASDFGHJKL:"'.split("") },
  { keys: "zxcvbnm,.?".split(""), shifted: "ZXCVBNM<>?".split("") },
];
// finger colors (touch-typing zones), by base key
const FINGER: Record<string, string> = {};
const zones: [string, string][] = [
  ["1qaz", "f-pinky"], ["2wsx", "f-ring"], ["3edc", "f-middle"], ["4rfv5tgb", "f-index"],
  ["6yhn7ujm", "f-index2"], ["8ik,", "f-middle2"], ["9ol.", "f-ring2"], ["0p;?-'", "f-pinky2"],
];
for (const [ks, cls] of zones) for (const k of ks) FINGER[k] = cls;

/** Which base key + shift is needed to type `ch`. */
export function keyFor(ch: string | undefined): { key: string; shift: boolean } | null {
  if (!ch) return null;
  if (ch === " ") return { key: " ", shift: false };
  if (ch === "?") return { key: "?", shift: true };
  for (const row of ROWS) {
    const i = row.keys.indexOf(ch);
    if (i >= 0) return { key: row.keys[i], shift: false };
    const j = row.shifted.indexOf(ch);
    if (j >= 0) return { key: row.keys[j], shift: true };
  }
  return null;
}

interface Props {
  target?: string; // next character to type
  highlight: boolean; // highlight the next key
  strong: boolean; // hint mode: pulse strongly
  onKey: (ch: string) => void;
}

export default function OnScreenKeyboard({ target, highlight, strong, onKey }: Props) {
  const [shift, setShift] = useState(false);
  const want = highlight || strong ? keyFor(target) : null;
  const press = (k: string, i: number, rowIdx: number) => {
    const ch = shift ? ROWS[rowIdx].shifted[i] : k;
    onKey(ch);
    setShift(false);
  };
  return (
    <div className={`osk ${strong ? "strong" : ""}`}>
      {ROWS.map((row, ri) => (
        <div className="osk-row" key={ri} style={{ paddingLeft: `${ri * 0.6}em` }}>
          {ri === 3 && (
            <button className={`osk-key wide ${want?.shift ? "want" : ""} ${shift ? "on" : ""}`} onClick={() => setShift((s) => !s)}>
              ⇧ Shift
            </button>
          )}
          {row.keys.map((k, i) => (
            <button key={k} className={`osk-key ${FINGER[k] ?? ""} ${want?.key === k ? "want" : ""}`} onClick={() => press(k, i, ri)}>
              {shift ? row.shifted[i] : k}
            </button>
          ))}
          {ri === 3 && (
            <button className={`osk-key wide ${want?.shift ? "want" : ""} ${shift ? "on" : ""}`} onClick={() => setShift((s) => !s)}>
              Shift ⇧
            </button>
          )}
        </div>
      ))}
      <div className="osk-row">
        <button className={`osk-key space ${want?.key === " " ? "want" : ""}`} onClick={() => onKey(" ")}>
          space
        </button>
      </div>
    </div>
  );
}
