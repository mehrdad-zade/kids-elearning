// Plays macOS `say` audio from the server, one clip at a time. Falls back to the
// browser's speechSynthesis if the server can't synthesize.

export interface SpeakOpts {
  voice?: string;
  rate?: number;
  onProgress?: (fraction: number) => void;
}

let current: HTMLAudioElement | null = null;
let currentResolve: (() => void) | null = null;
let token = 0;

// Phones (iOS Safari especially) only allow audio that starts from a tap. We keep ONE
// audio element and "unlock" it on the first touch; later clips reuse it, so speech
// can still play after key presses and timers.
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
let player: HTMLAudioElement | null = null;
function getPlayer() {
  if (!player) {
    player = new Audio();
    player.preload = "auto";
    (player as any).playsInline = true;
  }
  return player;
}
let unlocked = false;
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  if (current) return; // already playing from a tap, so it's unlocked
  const p = getPlayer();
  p.src = SILENT;
  p.play().catch(() => {}); // a real clip may replace it straight away (AbortError), which is fine
}
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlockAudio, { capture: true, once: true });
  window.addEventListener("keydown", unlockAudio, { capture: true, once: true });
}

export function ttsUrl(text: string, voice = "", rate = 160) {
  return `/api/tts?${new URLSearchParams({ text, voice, rate: String(Math.round(rate)) })}`;
}

export function stopSpeaking() {
  token++;
  if (current) {
    current.pause();
    current.onended = current.onerror = current.onplay = null;
    current = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  currentResolve?.();
  currentResolve = null;
}

/** Speak text, interrupting anything already playing. Resolves when done or interrupted. */
export function speak(text: string, opts: SpeakOpts = {}): Promise<void> {
  stopSpeaking();
  const my = ++token;
  const t = text.trim();
  if (!t) return Promise.resolve();
  return new Promise<void>((resolve) => {
    currentResolve = resolve;
    const audio = getPlayer();
    audio.src = ttsUrl(t, opts.voice, opts.rate);
    current = audio;
    let raf = 0;
    const tick = () => {
      if (audio.duration && opts.onProgress) opts.onProgress(audio.currentTime / audio.duration);
      raf = requestAnimationFrame(tick);
    };
    const done = () => {
      cancelAnimationFrame(raf);
      if (my === token) {
        current = null;
        currentResolve = null;
      }
      resolve();
    };
    audio.onplay = () => opts.onProgress && (raf = requestAnimationFrame(tick));
    audio.onended = () => {
      opts.onProgress?.(1);
      done();
    };
    audio.onerror = () => {
      cancelAnimationFrame(raf);
      if (my !== token) return resolve();
      fallbackSpeak(t, opts).then(done);
    };
    audio.play().catch(() => {
      if (my === token) fallbackSpeak(t, opts).then(done);
      else resolve();
    });
  });
}

function fallbackSpeak(text: string, opts: SpeakOpts): Promise<void> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = Math.max(0.5, Math.min(1.5, (opts.rate ?? 160) / 175));
    u.onend = () => resolve();
    u.onerror = () => resolve();
    if (opts.onProgress) {
      u.onboundary = (e) => opts.onProgress!(e.charIndex / text.length);
    }
    window.speechSynthesis.speak(u);
  });
}

/** Warm the server cache in the background (2 at a time) so clicks are instant. */
export async function prefetch(texts: string[], voice = "", rate = 160) {
  const queue = [...new Set(texts.map((t) => t.trim()).filter(Boolean))];
  const worker = async () => {
    while (queue.length) {
      const t = queue.shift()!;
      try {
        await fetch(ttsUrl(t, voice, rate));
      } catch {
        /* ignore */
      }
    }
  };
  await Promise.all([worker(), worker()]);
}
