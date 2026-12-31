import type { Settings } from "./settings";
import type { Look } from "./wardrobe";
import type { ChessAction, ChessProgress } from "./chess/progress";

export interface Profile {
  id: number;
  name: string;
  age: number;
  avatar: string;
  settings: Settings;
}
export interface TextRow {
  id: number;
  profile_id: number | null;
  title: string;
  body: string;
  source: "ai" | "pasted";
  created_at: string;
}
export interface ImageRow {
  id: number;
  filename: string;
  name: string;
  enabled: number;
}
export interface Outfit {
  id: number;
  profileId: number;
  name: string;
  look: Look | null;
  createdAt: string;
  updatedAt: string;
}
/** Dress Up (and Chess, if a parent asks for it) opens once today's reading and math are finished, unless the parent turned that rule off. */
export interface DressUpStatus {
  unlocked: boolean;
  readingDone: boolean;
  mathDone: boolean;
  msToday: number;
}
export interface Rewards {
  stars: number;
  streak: number;
  puzzles: { id: number; image_key: string; title: string | null; pieces: number; at: string }[];
}

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body instanceof FormData || body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data as T;
}

export interface AppInfo {
  model: string;
  models: { id: string; envVar: string; selected: boolean }[];
  aiReady: boolean;
  lan: boolean;
  urls: string[];
  bonjour: string | null;
  qrSvg: string | null;
}

export const api = {
  info: () => req<AppInfo>("GET", "/api/info"),
  profiles: () => req<Profile[]>("GET", "/api/profiles"),
  createProfile: (p: { name: string; age: number; avatar: string }) => req<Profile>("POST", "/api/profiles", p),
  updateProfile: (id: number, p: Partial<Profile> & { resetSettings?: boolean }) => req<Profile>("PUT", `/api/profiles/${id}`, p),
  deleteProfile: (id: number) => req("DELETE", `/api/profiles/${id}`),

  parent: () => req<{ hasPin: boolean }>("GET", "/api/parent"),
  verifyPin: (pin: string) => req<{ ok: boolean }>("POST", "/api/parent/verify", { pin }),
  setPin: (pin: string, newPin: string) => req("POST", "/api/parent/pin", { pin, newPin }),

  texts: (profileId?: number) => req<TextRow[]>("GET", `/api/texts${profileId ? `?profileId=${profileId}` : ""}`),
  addText: (t: { title?: string; body: string; profileId?: number | null }) => req<TextRow>("POST", "/api/texts", t),
  updateText: (id: number, t: { title: string; body: string; profileId: number | null }) => req<TextRow>("PUT", `/api/texts/${id}`, t),
  deleteText: (id: number) => req("DELETE", `/api/texts/${id}`),
  generate: (profileId: number, opts: { topic?: string; tricky?: boolean }) =>
    req<{ text: TextRow; practice: string[] }>("POST", "/api/ai/generate", { profileId, ...opts }),

  images: () => req<ImageRow[]>("GET", "/api/images"),
  uploadImages: (files: FileList) => {
    const fd = new FormData();
    for (const f of Array.from(files)) fd.append("files", f);
    return req<{ added: number }>("POST", "/api/images", fd);
  },
  setImageEnabled: (id: number, enabled: boolean) => req("PATCH", `/api/images/${id}`, { enabled }),
  deleteImage: (id: number) => req("DELETE", `/api/images/${id}`),

  startSession: (s: { profileId: number; kind: "reading" | "math" | "dressup" | "chess"; textId?: number | null; imageKey?: string | null }) =>
    req<{ id: number }>("POST", "/api/sessions", s),
  logEvents: (sessionId: number, events: GameEvent[]) => req("POST", `/api/sessions/${sessionId}/events`, events),
  finishSession: (sessionId: number, s: SessionSummary) => req("POST", `/api/sessions/${sessionId}/finish`, s),

  dressUp: (profileId: number) => req<DressUpStatus>("GET", `/api/profiles/${profileId}/dressup`),
  outfits: (profileId: number) => req<Outfit[]>("GET", `/api/profiles/${profileId}/outfits`),
  saveOutfit: (profileId: number, o: { name?: string; look: Look }) => req<Outfit>("POST", `/api/profiles/${profileId}/outfits`, o),
  updateOutfit: (id: number, o: { name?: string; look: Look }) => req<Outfit>("PUT", `/api/outfits/${id}`, o),
  deleteOutfit: (id: number) => req("DELETE", `/api/outfits/${id}`),

  chess: (profileId: number) => req<{ status: DressUpStatus | null; progress: ChessProgress }>("GET", `/api/profiles/${profileId}/chess`),
  chessAction: (profileId: number, a: ChessAction) => req<ChessProgress>("POST", `/api/profiles/${profileId}/chess`, a),

  rewards: (profileId: number) => req<Rewards>("GET", `/api/profiles/${profileId}/rewards`),
  stats: (profileId: number) => req<any>("GET", `/api/profiles/${profileId}/stats`),
  voices: () => req<{ name: string; locale: string }[]>("GET", "/api/voices"),
};

export interface GameEvent {
  type: "key_ok" | "key_err" | "word_done" | "math_ok" | "math_err";
  expected?: string;
  typed?: string;
  word?: string;
  meta?: string;
  ms?: number;
}
export interface SessionSummary {
  accuracy: number | null;
  durationMs: number;
  piecesEarned: number;
  completedPuzzle: boolean;
  stars: number;
  puzzleTitle?: string | null;
  pieces?: number;
}

/** Buffers game events and flushes them to the server. */
export class SessionLogger {
  private buf: GameEvent[] = [];
  private timer: number;
  readonly started = Date.now();
  constructor(public readonly id: number) {
    this.timer = window.setInterval(() => this.flush(), 5000);
  }
  log(e: GameEvent) {
    this.buf.push(e);
  }
  flush() {
    if (!this.buf.length) return;
    const batch = this.buf.splice(0);
    api.logEvents(this.id, batch).catch(() => this.buf.unshift(...batch));
  }
  finish(s: SessionSummary) {
    this.flush();
    return api.finishSession(this.id, s).catch(() => {});
  }
  close() {
    this.flush();
    clearInterval(this.timer);
  }
}
