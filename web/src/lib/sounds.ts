// Tiny synthesized sound effects (no audio files needed).

let ctx: AudioContext | null = null;
let muted = false;
export const setMuted = (m: boolean): void => {
  muted = m;
};

function ac() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.15, when = 0, slideTo?: number) {
  if (muted) return;
  const c = ac();
  const t = c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Create/resume the AudioContext inside the first tap so phones allow sound effects.
if (typeof window !== "undefined") {
  const once = () => {
    try {
      ac();
    } catch {
      /* ignore */
    }
  };
  window.addEventListener("pointerdown", once, { capture: true, once: true });
  window.addEventListener("keydown", once, { capture: true, once: true });
}

export const sfx = {
  tick: () => tone(880, 0.06, "triangle", 0.06),
  bonk: () => {
    tone(220, 0.18, "square", 0.07, 0, 140);
    tone(160, 0.22, "sine", 0.12, 0.02, 90);
  },
  ding: () => {
    tone(1046, 0.25, "sine", 0.12);
    tone(1568, 0.35, "sine", 0.08, 0.08);
  },
  word: () => {
    tone(660, 0.12, "triangle", 0.1);
    tone(990, 0.18, "triangle", 0.1, 0.08);
  },
  snap: () => {
    tone(1200, 0.05, "square", 0.05);
    tone(600, 0.08, "triangle", 0.1, 0.03);
  },
  whoosh: () => tone(300, 0.25, "sine", 0.05, 0, 900),
  fanfare: () => {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, "triangle", 0.1, i * 0.12));
    tone(1318, 0.6, "sine", 0.1, 0.5);
  },
};
