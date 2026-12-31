import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

export const DATA_DIR = path.resolve(process.cwd(), "data");
export const IMAGES_DIR = path.join(DATA_DIR, "images");
export const TTS_DIR = path.join(DATA_DIR, "tts-cache");
for (const d of [DATA_DIR, IMAGES_DIR, TTS_DIR]) fs.mkdirSync(d, { recursive: true });

export const db = new Database(path.join(DATA_DIR, "app.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const migrations: string[] = [
  `
  CREATE TABLE profiles (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    age INTEGER NOT NULL DEFAULT 6,
    avatar TEXT NOT NULL DEFAULT '🦄',
    settings_json TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE parent (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    pin_hash TEXT
  );
  INSERT INTO parent (id, pin_hash) VALUES (1, NULL);
  CREATE TABLE texts (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'pasted',
    level INTEGER,
    topic TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE images (
    id INTEGER PRIMARY KEY,
    filename TEXT NOT NULL,
    name TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE sessions (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    text_id INTEGER REFERENCES texts(id) ON DELETE SET NULL,
    image_key TEXT,
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at TEXT,
    accuracy REAL,
    duration_ms INTEGER,
    pieces_earned INTEGER DEFAULT 0,
    completed_puzzle INTEGER DEFAULT 0,
    stars INTEGER DEFAULT 0
  );
  CREATE TABLE events (
    id INTEGER PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    expected TEXT,
    typed TEXT,
    word TEXT,
    meta TEXT,
    ms INTEGER,
    at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX events_session ON events(session_id);
  CREATE TABLE puzzles_done (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    image_key TEXT NOT NULL,
    title TEXT,
    pieces INTEGER,
    at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `,
  // Starter texts so the app works offline before any AI story or paste.
  `
  INSERT INTO texts (title, body, source, level) VALUES
  ('The Cat', 'I see a cat. The cat is big. Is the cat sad? No! The cat can nap.', 'pasted', 4),
  ('Fun in the Sun', 'We go to the sun and sand. Mom has a red hat. I dig a big hole! Can you see my dog? He can dig too.', 'pasted', 5),
  ('The Lost Kite', 'Sam had a green kite. The wind took it up, up, up! Where did it go? Sam ran to the park. The kite was in a tree. Dad helped Sam get it down.', 'pasted', 6),
  ('Pip the Penguin', 'Pip is a little penguin who lives on the ice. Every morning, Pip slides on his tummy to the sea. "Splash!" says Pip. He swims fast and catches a fish. Then he goes home to his family for a nap.', 'pasted', 7),
  ('The Moon Garden', 'Lily planted a garden that only bloomed at night. When the moon came out, white flowers opened like tiny stars. Owls sat on the fence and watched. "This is the best garden in the world," Lily whispered, and the flowers seemed to agree.', 'pasted', 9);
  `,
  // Dress Up game: saved looks. Play time is kept in sessions (kind = 'dressup');
  // the parent's on/off switch lives in profiles.settings_json (settings.games).
  `
  CREATE TABLE outfits (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    look_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX outfits_profile ON outfits(profile_id);
  CREATE INDEX sessions_profile_kind ON sessions(profile_id, kind, started_at);
  `,
  // Chess: lesson, practice and game progress as one JSON document per child (see web/src/lib/chess/progress.ts).
  `
  CREATE TABLE chess_progress (
    profile_id INTEGER PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `,
];

const version = db.pragma("user_version", { simple: true }) as number;
for (let v = version; v < migrations.length; v++) {
  db.transaction(() => {
    db.exec(migrations[v]);
    db.pragma(`user_version = ${v + 1}`);
  })();
}
