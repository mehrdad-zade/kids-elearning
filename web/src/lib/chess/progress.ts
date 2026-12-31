// A child's chess progress. The same pure function runs in the browser (so the screen updates at once)
// and on the server (which keeps the real copy), so two open devices do not overwrite each other.
import type { Color, Level } from "./engine";
import { LESSONS } from "./lessons";
import type { Skill } from "./steps";

export interface LessonProgress {
  step: number; // where to continue
  done: boolean;
  stars: number; // 0-3, best result
  plays: number;
  skipped?: boolean; // marked as known by a parent
}
export interface SkillProgress {
  right: number;
  wrong: number;
  recent: string; // the last answers, like "11011"
  at: number; // ms, last practiced
}
export interface SavedGame {
  level: Level;
  color: Color;
  moves: string[];
}
export interface GameRecord {
  level: Level;
  result: "win" | "loss" | "draw";
  moves: number;
  at: number;
}
export interface ChessProgress {
  current: string | null;
  lessons: Record<string, LessonProgress>;
  skills: Partial<Record<Skill, SkillProgress>>;
  games: GameRecord[];
  saved: SavedGame | null;
  theme: string;
}
export type ChessAction =
  | { type: "step"; lesson: string; step: number }
  | { type: "finish"; lesson: string; stars: number }
  | { type: "answer"; skill: Skill; ok: boolean }
  | { type: "save"; game: SavedGame | null }
  | { type: "game"; level: Level; result: GameRecord["result"]; moves: number }
  | { type: "theme"; theme: string }
  // parent area
  | { type: "startAt"; lesson: string }
  | { type: "reset" };

export const THEMES = ["wood", "candy", "ocean", "forest"];
export const emptyProgress = (): ChessProgress => ({ current: null, lessons: {}, skills: {}, games: [], saved: null, theme: "wood" });

const FRESH: LessonProgress = { step: 0, done: false, stars: 0, plays: 0 };

export function applyChess(p: ChessProgress, a: ChessAction, now = Date.now()): ChessProgress {
  switch (a.type) {
    case "step": {
      const cur = p.lessons[a.lesson] ?? FRESH;
      return { ...p, current: a.lesson, lessons: { ...p.lessons, [a.lesson]: { ...cur, step: a.step } } };
    }
    case "finish": {
      const cur = p.lessons[a.lesson] ?? FRESH;
      return {
        ...p,
        current: a.lesson,
        lessons: { ...p.lessons, [a.lesson]: { step: 0, done: true, stars: Math.max(cur.stars, a.stars), plays: cur.plays + 1 } },
      };
    }
    case "answer": {
      const cur = p.skills[a.skill] ?? { right: 0, wrong: 0, recent: "", at: 0 };
      return {
        ...p,
        skills: {
          ...p.skills,
          [a.skill]: { right: cur.right + (a.ok ? 1 : 0), wrong: cur.wrong + (a.ok ? 0 : 1), recent: (cur.recent + (a.ok ? "1" : "0")).slice(-6), at: now },
        },
      };
    }
    case "save":
      return { ...p, saved: a.game };
    case "game":
      return { ...p, saved: null, games: [...p.games, { level: a.level, result: a.result, moves: a.moves, at: now }].slice(-100) };
    case "theme":
      return { ...p, theme: a.theme };
    case "startAt": {
      const at = LESSONS.findIndex((l) => l.id === a.lesson);
      if (at < 0) return p;
      const lessons = { ...p.lessons };
      LESSONS.forEach((l, i) => {
        const cur = lessons[l.id];
        if (i < at && !cur?.done) lessons[l.id] = { ...FRESH, done: true, skipped: true };
        else if (i >= at && cur?.skipped) delete lessons[l.id];
      });
      return { ...p, current: a.lesson, lessons: { ...lessons, [a.lesson]: { ...(lessons[a.lesson] ?? FRESH), step: 0, done: false } } };
    }
    case "reset":
      return { ...emptyProgress(), theme: p.theme };
  }
}

/** Fill in anything missing from an older or damaged saved copy. */
export function cleanProgress(x: unknown): ChessProgress {
  const p = (x && typeof x === "object" ? x : {}) as Partial<ChessProgress>;
  return { ...emptyProgress(), ...p, theme: THEMES.includes(p.theme ?? "") ? p.theme! : "wood" };
}

/** Where to continue: the unfinished lesson last opened, else the next one after it, else the first one left. */
export function nextLesson(p: ChessProgress): string | null {
  const open = (id: string) => !p.lessons[id]?.done;
  // A finished lesson that was opened again and left half way also counts as "where they left off".
  if (p.current && (open(p.current) || p.lessons[p.current].step > 0) && LESSONS.some((l) => l.id === p.current)) return p.current;
  const at = LESSONS.findIndex((l) => l.id === p.current);
  return (LESSONS.slice(at + 1).find((l) => open(l.id)) ?? LESSONS.find((l) => open(l.id)))?.id ?? null;
}
/** In guided order a lesson opens when all lessons before it are done. */
export const lessonOpen = (p: ChessProgress, id: string, guided: boolean) =>
  !guided || !!p.lessons[id]?.done || LESSONS.slice(0, LESSONS.findIndex((l) => l.id === id)).every((l) => p.lessons[l.id]?.done);

/** 0 to 1, from recent answers. Null when never practiced. */
export const mastery = (s?: SkillProgress) => (s?.recent ? [...s.recent].filter((c) => c === "1").length / s.recent.length : null);

/** Skills from finished lessons, the ones that need practice most first: weak ones, then ones not seen for long. */
export function reviewSkills(p: ChessProgress, count: number, now = Date.now()): Skill[] {
  const known = LESSONS.flatMap((l) => (l.kind === "lesson" && l.skill && p.lessons[l.id]?.done ? [l.skill] : []));
  const need = (k: Skill) => {
    const s = p.skills[k];
    const days = s ? Math.min(14, (now - s.at) / 86400000) : 14;
    return (1 - (mastery(s) ?? 0.5)) * 2 + days / 14;
  };
  return known.sort((a, b) => need(b) - need(a)).slice(0, count);
}

/** A level that fits: up after two wins in a row, down after two losses in a row. */
export function autoLevel(games: GameRecord[]): Level {
  const last = games.at(-1);
  if (!last) return 1;
  const prev = games.at(-2);
  const twice = prev && prev.level === last.level && prev.result === last.result;
  const next = last.level + (twice && last.result === "win" ? 1 : twice && last.result === "loss" ? -1 : 0);
  return Math.max(1, Math.min(4, next)) as Level;
}
