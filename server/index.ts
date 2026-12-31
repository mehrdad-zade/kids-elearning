import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, IMAGES_DIR } from "./db.ts";
import { synthesize, listVoices } from "./tts.ts";
import { generateStory, AiUnavailable } from "./ai.ts";
import { mergeSettings, defaultSettings } from "../web/src/lib/settings.ts";
import { sanitizeLook } from "../web/src/lib/wardrobe.ts";
import { applyChess, cleanProgress, THEMES, type ChessAction } from "../web/src/lib/chess/progress.ts";
import { LESSONS } from "../web/src/lib/chess/lessons.ts";
import { SKILLS, type Skill } from "../web/src/lib/chess/steps.ts";
import { z } from "zod";
import { selectedModel, modelChoices } from "./config.ts";
import { lanUrls, bonjourUrl } from "./network.ts";
import QRCode from "qrcode";

const PORT = Number(process.env.PORT) || 5173;
// LAN_ACCESS=False in .env keeps the app reachable only from this Mac.
const LAN = !/^(false|no|0|off)$/i.test((process.env.LAN_ACCESS ?? "true").trim());
const HOST = LAN ? "0.0.0.0" : "127.0.0.1";
const isProd = process.env.NODE_ENV === "production";
const app = express();
app.use(express.json({ limit: "2mb" }));

type Row = Record<string, any>;
const wrap =
  (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) =>
    Promise.resolve(fn(req, res)).catch(next);

// ---------- profiles ----------
function profileOut(p: Row) {
  return { id: p.id, name: p.name, age: p.age, avatar: p.avatar, settings: mergeSettings(p.age, p.settings_json ? JSON.parse(p.settings_json) : null) };
}
function getProfile(id: number) {
  const p = db.prepare("SELECT * FROM profiles WHERE id = ?").get(id) as Row | undefined;
  return p ? profileOut(p) : null;
}

app.get("/api/profiles", (_req, res) => {
  const rows = db.prepare("SELECT * FROM profiles ORDER BY id").all() as Row[];
  res.json(rows.map(profileOut));
});
app.post("/api/profiles", (req, res) => {
  const { name, age = 6, avatar = "🦄" } = req.body ?? {};
  if (!name?.trim()) return res.status(400).json({ error: "Name is required" });
  const info = db.prepare("INSERT INTO profiles (name, age, avatar) VALUES (?, ?, ?)").run(name.trim(), clampAge(age), avatar);
  res.json(getProfile(Number(info.lastInsertRowid)));
});
app.put("/api/profiles/:id", (req, res) => {
  const id = Number(req.params.id);
  const cur = getProfile(id);
  if (!cur) return res.status(404).json({ error: "Not found" });
  const { name = cur.name, age = cur.age, avatar = cur.avatar, settings, resetSettings } = req.body ?? {};
  const json = resetSettings ? JSON.stringify(defaultSettings(clampAge(age))) : JSON.stringify(settings ?? cur.settings);
  db.prepare("UPDATE profiles SET name=?, age=?, avatar=?, settings_json=? WHERE id=?").run(name, clampAge(age), avatar, json, id);
  res.json(getProfile(id));
});
app.delete("/api/profiles/:id", (req, res) => {
  db.prepare("DELETE FROM profiles WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});
function clampAge(a: unknown) {
  return Math.max(3, Math.min(10, Math.round(Number(a)) || 6));
}

// ---------- parent PIN ----------
function hashPin(pin: string, salt = crypto.randomBytes(16).toString("hex")) {
  return `${salt}:${crypto.scryptSync(pin, salt, 32).toString("hex")}`;
}
function checkPin(pin: string) {
  const row = db.prepare("SELECT pin_hash FROM parent WHERE id = 1").get() as Row;
  if (!row.pin_hash) return true;
  const [salt, hash] = row.pin_hash.split(":");
  const test = crypto.scryptSync(String(pin ?? ""), salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(test, "hex"));
}
app.get("/api/parent", (_req, res) => {
  const row = db.prepare("SELECT pin_hash FROM parent WHERE id = 1").get() as Row;
  res.json({ hasPin: !!row.pin_hash });
});
app.post("/api/parent/verify", (req, res) => res.json({ ok: checkPin(req.body?.pin) }));
app.post("/api/parent/pin", (req, res) => {
  const { pin, newPin } = req.body ?? {};
  if (!checkPin(pin)) return res.status(403).json({ error: "Wrong PIN" });
  const value = newPin ? hashPin(String(newPin)) : null;
  db.prepare("UPDATE parent SET pin_hash = ? WHERE id = 1").run(value);
  res.json({ ok: true });
});

// ---------- texts ----------
app.get("/api/texts", (req, res) => {
  const pid = req.query.profileId ? Number(req.query.profileId) : null;
  const rows = pid
    ? db.prepare("SELECT * FROM texts WHERE profile_id IS NULL OR profile_id = ? ORDER BY id DESC").all(pid)
    : db.prepare("SELECT * FROM texts ORDER BY id DESC").all();
  res.json(rows);
});
app.post("/api/texts", (req, res) => {
  const { title, body, profileId = null, source = "pasted", topic = null } = req.body ?? {};
  if (!body?.trim()) return res.status(400).json({ error: "Text is empty" });
  const firstWords = body.trim().replace(/[^A-Za-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean).slice(0, 5).join(" ");
  const t = (title?.trim() || `${firstWords}…`).slice(0, 80);
  const info = db
    .prepare("INSERT INTO texts (profile_id, title, body, source, topic) VALUES (?, ?, ?, ?, ?)")
    .run(profileId, t, body.trim(), source, topic);
  res.json(db.prepare("SELECT * FROM texts WHERE id = ?").get(info.lastInsertRowid));
});
app.put("/api/texts/:id", (req, res) => {
  const { title, body, profileId = null } = req.body ?? {};
  db.prepare("UPDATE texts SET title=?, body=?, profile_id=? WHERE id=?").run(title, body, profileId, Number(req.params.id));
  res.json(db.prepare("SELECT * FROM texts WHERE id = ?").get(Number(req.params.id)));
});
app.delete("/api/texts/:id", (req, res) => {
  db.prepare("DELETE FROM texts WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- AI ----------
function trickyWordsFor(profileId: number, limit = 10): string[] {
  const rows = db
    .prepare(
      `SELECT lower(e.word) w, COUNT(*) n FROM events e JOIN sessions s ON s.id = e.session_id
       WHERE s.profile_id = ? AND e.type = 'key_err' AND e.word IS NOT NULL AND e.at > datetime('now','-30 days')
       GROUP BY w ORDER BY n DESC LIMIT ?`,
    )
    .all(profileId, limit) as Row[];
  return rows.map((r) => r.w.replace(/[^a-z']/g, "")).filter(Boolean);
}
app.post(
  "/api/ai/generate",
  wrap(async (req, res) => {
    const { profileId, topic, tricky } = req.body ?? {};
    const p = getProfile(Number(profileId));
    if (!p) return res.status(404).json({ error: "Profile not found" });
    try {
      const tw = tricky ? trickyWordsFor(p.id) : trickyWordsFor(p.id, 4);
      const story = await generateStory({ name: p.name, age: p.age, settings: p.settings, topic, trickyWords: tw });
      const info = db
        .prepare("INSERT INTO texts (profile_id, title, body, source, level, topic) VALUES (?, ?, ?, 'ai', ?, ?)")
        .run(p.id, story.title.slice(0, 80), story.paragraph, p.age, topic ?? null);
      res.json({ text: db.prepare("SELECT * FROM texts WHERE id = ?").get(info.lastInsertRowid), practice: story.words_to_practice });
    } catch (e) {
      if (e instanceof AiUnavailable) return res.status(503).json({ error: e.message });
      throw e;
    }
  }),
);

// ---------- images ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: IMAGES_DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype)),
});
app.use("/images", express.static(IMAGES_DIR, { maxAge: "7d" }));
app.get("/api/images", (_req, res) => res.json(db.prepare("SELECT * FROM images ORDER BY id DESC").all()));
app.post("/api/images", upload.array("files", 30), (req, res) => {
  const files = (req.files as Express.Multer.File[]) ?? [];
  const ins = db.prepare("INSERT INTO images (filename, name) VALUES (?, ?)");
  for (const f of files) ins.run(f.filename, path.parse(f.originalname).name.slice(0, 60));
  res.json({ added: files.length });
});
app.patch("/api/images/:id", (req, res) => {
  db.prepare("UPDATE images SET enabled = ? WHERE id = ?").run(req.body?.enabled ? 1 : 0, Number(req.params.id));
  res.json({ ok: true });
});
app.delete("/api/images/:id", (req, res) => {
  const row = db.prepare("SELECT filename FROM images WHERE id = ?").get(Number(req.params.id)) as Row | undefined;
  if (row) {
    fs.rmSync(path.join(IMAGES_DIR, path.basename(row.filename)), { force: true });
    db.prepare("DELETE FROM images WHERE id = ?").run(Number(req.params.id));
  }
  res.json({ ok: true });
});

// ---------- sessions & events ----------
app.post("/api/sessions", (req, res) => {
  const { profileId, kind, textId = null, imageKey = null } = req.body ?? {};
  if (!["reading", "math", "dressup", "chess"].includes(kind)) return res.status(400).json({ error: "Unknown activity" });
  const refusal = kind === "dressup" ? dressUpRefusal(Number(profileId)) : kind === "chess" ? chessRefusal(Number(profileId)) : null;
  if (refusal) return res.status(403).json({ error: refusal });
  const info = db.prepare("INSERT INTO sessions (profile_id, kind, text_id, image_key) VALUES (?, ?, ?, ?)").run(profileId, kind, textId, imageKey);
  res.json({ id: Number(info.lastInsertRowid) });
});
app.post("/api/sessions/:id/events", (req, res) => {
  const sid = Number(req.params.id);
  const events = Array.isArray(req.body) ? req.body : [];
  const ins = db.prepare("INSERT INTO events (session_id, type, expected, typed, word, meta, ms) VALUES (?, ?, ?, ?, ?, ?, ?)");
  db.transaction(() => {
    for (const e of events.slice(0, 2000)) ins.run(sid, e.type, e.expected ?? null, e.typed ?? null, e.word ?? null, e.meta ?? null, e.ms ?? null);
  })();
  res.json({ ok: true });
});
app.post("/api/sessions/:id/finish", (req, res) => {
  const sid = Number(req.params.id);
  const { accuracy = null, durationMs = null, piecesEarned = 0, completedPuzzle = false, stars = 0, puzzleTitle = null, pieces = null } = req.body ?? {};
  const before = db.prepare("SELECT completed_puzzle FROM sessions WHERE id = ?").get(sid) as Row | undefined;
  if (!before) return res.status(404).json({ error: "Not found" });
  db.prepare(
    "UPDATE sessions SET finished_at = datetime('now'), accuracy=?, duration_ms=?, pieces_earned=?, completed_puzzle=?, stars=? WHERE id=?",
  ).run(accuracy, durationMs, piecesEarned, completedPuzzle || before.completed_puzzle ? 1 : 0, stars, sid);
  if (completedPuzzle && !before.completed_puzzle) {
    const s = db.prepare("SELECT profile_id, image_key FROM sessions WHERE id = ?").get(sid) as Row | undefined;
    if (s?.image_key) db.prepare("INSERT INTO puzzles_done (profile_id, image_key, title, pieces) VALUES (?, ?, ?, ?)").run(s.profile_id, s.image_key, puzzleTitle, pieces);
  }
  res.json({ ok: true });
});

// ---------- Dress Up game ----------
// A parent can hide the game per child (settings.games.dressUp). By default it also stays locked until the child has
// finished a reading and a math session that day (settings.games.unlockAfterLearning). The server enforces both.
function dressUpStatus(profileId: number) {
  const games = getProfile(profileId)?.settings.games;
  return games?.dressUp ? playStatus(profileId, "dressup", games.unlockAfterLearning) : null;
}
/** Today's learning and play time, and whether a game is open because of it. */
function playStatus(profileId: number, kind: "dressup" | "chess", unlockAfterLearning: boolean) {
  const r = db
    .prepare(
      `SELECT COALESCE(SUM(kind = 'reading' AND finished_at IS NOT NULL AND date(finished_at,'localtime') = date('now','localtime')),0) reading,
              COALESCE(SUM(kind = 'math' AND finished_at IS NOT NULL AND date(finished_at,'localtime') = date('now','localtime')),0) math,
              COALESCE(SUM(CASE WHEN kind = ? AND date(started_at,'localtime') = date('now','localtime') THEN duration_ms END),0) ms
       FROM sessions WHERE profile_id = ? AND started_at > datetime('now','-7 days')`,
    )
    .get(kind, profileId) as Row;
  const readingDone = r.reading > 0;
  const mathDone = r.math > 0;
  return { unlocked: !unlockAfterLearning || (readingDone && mathDone), readingDone, mathDone, msToday: r.ms as number };
}
/** Why this child cannot play right now, or null. */
function dressUpRefusal(profileId: number) {
  const st = dressUpStatus(profileId);
  if (!st) return "Dress Up is turned off";
  return st.unlocked ? null : "Finish a reading and a math session first";
}
const OutfitBody = z.object({ name: z.string().trim().max(40).optional(), look: z.unknown() });
function outfitOut(r: Row) {
  return { id: r.id, profileId: r.profile_id, name: r.name, look: sanitizeLook(JSON.parse(r.look_json)), createdAt: r.created_at, updatedAt: r.updated_at };
}
function parseOutfit(body: unknown) {
  const p = OutfitBody.safeParse(body ?? {});
  const look = p.success ? sanitizeLook(p.data.look) : null;
  return p.success && look ? { name: p.data.name, look } : null;
}
app.get("/api/profiles/:id/dressup", (req, res) => {
  const id = Number(req.params.id);
  const st = dressUpStatus(id);
  if (!st) return res.status(403).json({ error: "Dress Up is turned off" });
  res.json(st);
});
app.get("/api/profiles/:id/outfits", (req, res) => {
  const id = Number(req.params.id);
  const refusal = dressUpRefusal(id);
  if (refusal) return res.status(403).json({ error: refusal });
  res.json((db.prepare("SELECT * FROM outfits WHERE profile_id = ? ORDER BY id DESC").all(id) as Row[]).map(outfitOut));
});
app.post("/api/profiles/:id/outfits", (req, res) => {
  const id = Number(req.params.id);
  const refusal = dressUpRefusal(id);
  if (refusal) return res.status(403).json({ error: refusal });
  const o = parseOutfit(req.body);
  if (!o) return res.status(400).json({ error: "That look could not be saved" });
  const n = (db.prepare("SELECT COUNT(*) n FROM outfits WHERE profile_id = ?").get(id) as Row).n;
  if (n >= 200) return res.status(400).json({ error: "Too many saved looks. Delete some first." });
  const info = db.prepare("INSERT INTO outfits (profile_id, name, look_json) VALUES (?, ?, ?)").run(id, o.name || `Look ${n + 1}`, JSON.stringify(o.look));
  res.json(outfitOut(db.prepare("SELECT * FROM outfits WHERE id = ?").get(info.lastInsertRowid) as Row));
});
app.put("/api/outfits/:id", (req, res) => {
  const cur = db.prepare("SELECT * FROM outfits WHERE id = ?").get(Number(req.params.id)) as Row | undefined;
  if (!cur) return res.status(404).json({ error: "Not found" });
  const refusal = dressUpRefusal(cur.profile_id);
  if (refusal) return res.status(403).json({ error: refusal });
  const o = parseOutfit(req.body);
  if (!o) return res.status(400).json({ error: "That look could not be saved" });
  db.prepare("UPDATE outfits SET name = ?, look_json = ?, updated_at = datetime('now') WHERE id = ?").run(o.name || cur.name, JSON.stringify(o.look), cur.id);
  res.json(outfitOut(db.prepare("SELECT * FROM outfits WHERE id = ?").get(cur.id) as Row));
});
app.delete("/api/outfits/:id", (req, res) => {
  const cur = db.prepare("SELECT profile_id FROM outfits WHERE id = ?").get(Number(req.params.id)) as Row | undefined;
  if (!cur) return res.json({ ok: true });
  const refusal = dressUpRefusal(cur.profile_id);
  if (refusal) return res.status(403).json({ error: refusal });
  db.prepare("DELETE FROM outfits WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});

// ---------- Chess ----------
function chessStatus(profileId: number) {
  const c = getProfile(profileId)?.settings.chess;
  return c?.enabled ? playStatus(profileId, "chess", c.unlockAfterLearning) : null;
}
function chessRefusal(profileId: number) {
  const st = chessStatus(profileId);
  if (!st) return "Chess is turned off";
  return st.unlocked ? null : "Finish a reading and a math session first";
}
function chessProgress(profileId: number) {
  const row = db.prepare("SELECT state_json FROM chess_progress WHERE profile_id = ?").get(profileId) as Row | undefined;
  return cleanProgress(row ? JSON.parse(row.state_json) : null);
}
const LessonId = z.enum(LESSONS.map((l) => l.id) as [string, ...string[]]);
const LevelN = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const ChessActionBody = z.discriminatedUnion("type", [
  z.object({ type: z.literal("step"), lesson: LessonId, step: z.number().int().min(0).max(100) }),
  z.object({ type: z.literal("finish"), lesson: LessonId, stars: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal("answer"), skill: z.enum(Object.keys(SKILLS) as [Skill, ...Skill[]]), ok: z.boolean() }),
  z.object({
    type: z.literal("save"),
    game: z.object({ level: LevelN, color: z.enum(["w", "b"]), moves: z.array(z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)).max(1000) }).nullable(),
  }),
  z.object({ type: z.literal("game"), level: LevelN, result: z.enum(["win", "loss", "draw"]), moves: z.number().int().min(0).max(1000) }),
  z.object({ type: z.literal("theme"), theme: z.enum(THEMES as [string, ...string[]]) }),
  z.object({ type: z.literal("startAt"), lesson: LessonId }),
  z.object({ type: z.literal("reset") }),
]);
app.get("/api/profiles/:id/chess", (req, res) => {
  const id = Number(req.params.id);
  if (!getProfile(id)) return res.status(404).json({ error: "Not found" });
  // status is null when a parent turned chess off; progress still shows in the parent area
  res.json({ status: chessStatus(id), progress: chessProgress(id) });
});
app.post("/api/profiles/:id/chess", (req, res) => {
  const id = Number(req.params.id);
  if (!getProfile(id)) return res.status(404).json({ error: "Not found" });
  const a = ChessActionBody.safeParse(req.body);
  if (!a.success) return res.status(400).json({ error: "Unknown chess action" });
  const fromParent = a.data.type === "startAt" || a.data.type === "reset";
  const refusal = fromParent ? null : chessRefusal(id);
  if (refusal) return res.status(403).json({ error: refusal });
  const next = applyChess(chessProgress(id), a.data as ChessAction);
  db.prepare(
    "INSERT INTO chess_progress (profile_id, state_json) VALUES (?, ?) ON CONFLICT(profile_id) DO UPDATE SET state_json = excluded.state_json, updated_at = datetime('now')",
  ).run(id, JSON.stringify(next));
  res.json(next);
});

// ---------- rewards & stats ----------
// Dress Up never counts as learning. A chess visit counts as a learning activity once it earns a star.
const LEARNING = "(kind NOT IN ('dressup','chess') OR (kind = 'chess' AND stars > 0))";
function streak(profileId: number) {
  const days = (
    db.prepare(`SELECT DISTINCT date(finished_at, 'localtime') d FROM sessions WHERE profile_id = ? AND ${LEARNING} AND finished_at IS NOT NULL ORDER BY d DESC`).all(profileId) as Row[]
  ).map((r) => r.d as string);
  let n = 0;
  const day = new Date();
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (days[0] !== fmt(day)) day.setDate(day.getDate() - 1); // streak still alive if played yesterday
  for (const d of days) {
    if (d !== fmt(day)) break;
    n++;
    day.setDate(day.getDate() - 1);
  }
  return n;
}
app.get("/api/profiles/:id/rewards", (req, res) => {
  const id = Number(req.params.id);
  const stars = (db.prepare("SELECT COALESCE(SUM(stars),0) n FROM sessions WHERE profile_id = ?").get(id) as Row).n;
  const puzzles = db.prepare("SELECT * FROM puzzles_done WHERE profile_id = ? ORDER BY id DESC").all(id);
  res.json({ stars, streak: streak(id), puzzles });
});
app.get("/api/profiles/:id/stats", (req, res) => {
  const id = Number(req.params.id);
  const q = (sql: string, ...args: unknown[]) => db.prepare(sql).all(id, ...args) as Row[];
  res.json({
    perDay: q(
      `SELECT date(started_at,'localtime') day, SUM(${LEARNING}) sessions,
              ROUND(COALESCE(SUM(CASE WHEN ${LEARNING} THEN duration_ms END),0)/60000.0,1) minutes,
              ROUND(COALESCE(SUM(CASE WHEN kind = 'chess' THEN duration_ms END),0)/60000.0,1) chess,
              ROUND(COALESCE(SUM(CASE WHEN kind = 'dressup' THEN duration_ms END),0)/60000.0,1) dressup,
              ROUND(AVG(CASE WHEN kind='reading' THEN accuracy END)*100) reading, ROUND(AVG(CASE WHEN kind='math' THEN accuracy END)*100) math
       FROM sessions WHERE profile_id = ? AND finished_at IS NOT NULL AND started_at > datetime('now','-30 days') GROUP BY day ORDER BY day`,
    ),
    confusions: q(
      `SELECT e.expected, e.typed, COUNT(*) n FROM events e JOIN sessions s ON s.id=e.session_id
       WHERE s.profile_id=? AND e.type='key_err' GROUP BY e.expected, e.typed ORDER BY n DESC LIMIT 12`,
    ),
    letters: q(
      `SELECT e.expected letter, SUM(e.type='key_err') errors, SUM(e.type='key_ok') ok FROM events e JOIN sessions s ON s.id=e.session_id
       WHERE s.profile_id=? AND e.type IN ('key_ok','key_err') GROUP BY e.expected HAVING errors > 0 ORDER BY errors*1.0/(ok+errors) DESC LIMIT 12`,
    ),
    words: q(
      `SELECT lower(e.word) word, COUNT(*) n FROM events e JOIN sessions s ON s.id=e.session_id
       WHERE s.profile_id=? AND e.type='key_err' AND e.word IS NOT NULL GROUP BY lower(e.word) ORDER BY n DESC LIMIT 15`,
    ),
    math: q(
      `SELECT e.meta category, SUM(e.type='math_ok') ok, SUM(e.type='math_err') wrong FROM events e JOIN sessions s ON s.id=e.session_id
       WHERE s.profile_id=? AND e.type IN ('math_ok','math_err') GROUP BY e.meta ORDER BY e.meta`,
    ),
    totals: db
      .prepare(
        `SELECT SUM(${LEARNING}) sessions, ROUND(COALESCE(SUM(CASE WHEN ${LEARNING} THEN duration_ms END),0)/60000.0) minutes,
                ROUND(COALESCE(SUM(CASE WHEN kind = 'chess' THEN duration_ms END),0)/60000.0) chessMinutes,
                ROUND(COALESCE(SUM(CASE WHEN kind = 'dressup' THEN duration_ms END),0)/60000.0) dressupMinutes, COALESCE(SUM(stars),0) stars,
                COALESCE(SUM(completed_puzzle),0) puzzles FROM sessions WHERE profile_id=? AND finished_at IS NOT NULL`,
      )
      .get(id),
    streak: streak(id),
  });
});

// ---------- app info (model, phone link) ----------
app.get(
  "/api/info",
  wrap(async (_req, res) => {
    const urls = LAN ? lanUrls(PORT) : [];
    const phoneUrl = urls[0] ?? null;
    res.json({
      model: selectedModel(),
      models: modelChoices(),
      aiReady: !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
      lan: LAN,
      urls,
      bonjour: LAN ? bonjourUrl(PORT) : null,
      qrSvg: phoneUrl ? await QRCode.toString(phoneUrl, { type: "svg", margin: 1, width: 220 }) : null,
    });
  }),
);

// ---------- speech ----------
app.get(
  "/api/tts",
  wrap(async (req, res) => {
    const text = String(req.query.text ?? "");
    const file = await synthesize(text, String(req.query.voice ?? ""), Number(req.query.rate ?? 160));
    res.setHeader("Cache-Control", "public, max-age=604800");
    res.type("audio/mp4").sendFile(file);
  }),
);
app.get("/api/voices", wrap(async (_req, res) => res.json(await listVoices())));

app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Server error" });
});

// ---------- frontend ----------
if (isProd) {
  const dist = path.resolve("dist");
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({ configFile: path.resolve("vite.config.ts"), server: { middlewareMode: true }, appType: "spa" });
  app.use(vite.middlewares);
}

const server = app.listen(PORT, HOST, async () => {
  const urls = LAN ? lanUrls(PORT) : [];
  console.log(`\n  🧩 Little Learner is running!\n`);
  console.log(`  💻 On this Mac:   http://localhost:${PORT}`);
  if (urls.length) {
    console.log(`  📱 On your phone: ${urls[0]}   (same Wi-Fi)`);
    for (const u of urls.slice(1)) console.log(`                    ${u}`);
    console.log(`                    ${bonjourUrl(PORT)}   (iPhone also understands this one)`);
    console.log(`\n  Scan with your phone camera:\n`);
    const qr = await QRCode.toString(urls[0], { type: "terminal", small: true });
    console.log(qr.replace(/^/gm, "    "));
  } else if (LAN) {
    console.log(`  📱 No Wi-Fi network found, so there is no phone link right now.`);
  } else {
    console.log(`  📱 Phone access is off (LAN_ACCESS=False in .env).`);
  }
  console.log(`  🤖 AI model: ${selectedModel()}${process.env.ANTHROPIC_API_KEY ? "" : "  (no ANTHROPIC_API_KEY, so AI stories are off)"}`);
  console.log(`\n  Press Ctrl+C to stop.\n`);
});
server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n  ❌ Port ${PORT} is already in use. Is Little Learner already running? Or set PORT=xxxx in .env.\n`);
    process.exit(1);
  }
  throw err;
});
