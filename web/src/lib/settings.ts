// Shared between server and client. Per-profile settings with age-based defaults.

export type Op = "+" | "-";

export interface MathSlot {
  count: number;
  ops: Op[]; // which operations may appear
  operands: 2 | 3;
  max: number; // largest operand
  resultMax: number; // largest result (and largest intermediate)
  blank: "answer" | "any" | "operand"; // where the "?" goes
}

export interface Settings {
  // reading / writing
  fadeOpacity: number; // 0.05 - 0.6
  fontSize: number; // px
  font: "Andika" | "Lexend" | "Fredoka";
  letterSpacing: number; // em
  caseMode: "strict" | "lenient" | "ignore";
  punctuationMode: "type" | "auto";
  autoSpace: boolean;
  speakLetters: "off" | "name"; // say the letter's name ("bee") as it is typed
  speakWord: boolean;
  rereadSentence: boolean;
  hintAfter: number; // wrong tries before hint
  keyboard: "off" | "show" | "highlight";
  voice: string; // "" = system voice (Siri if chosen in System Settings)
  rate: number; // words per minute
  karaoke: boolean;
  dictation: boolean; // hide word until typed (spelling from hearing)
  ai: {
    sentences: number;
    maxWordLength: number;
    topics: string; // comma separated
    sightWords: string; // comma separated
    includeName: boolean;
    trickyWords: string; // comma separated, parent-provided
  };
  math: {
    slots: MathSlot[];
    shuffle: boolean;
    dotsMode: boolean; // show dots instead of numerals (3-4 year olds)
    helperAfter: number; // wrong tries before visual helper
  };
  puzzle: {
    ghostOpacity: number;
    snapTolerance: number; // fraction of piece size
    shape: "jigsaw" | "square";
  };
  games: {
    dressUp: boolean; // show the Dress Up game to this child
    unlockAfterLearning: boolean; // keep it locked until a reading and a math session are finished that day
    dailyMinutes: number; // 0 = no limit
  };
  chess: {
    enabled: boolean;
    unlockAfterLearning: boolean; // keep it locked until a reading and a math session are finished that day
    dailyMinutes: number; // 0 = no limit
    voice: boolean; // read everything aloud
    sounds: boolean; // move and win sounds
    order: "free" | "guided"; // guided: a lesson opens when the ones before it are done
    gamesAfterLessons: boolean; // real games open after the checkmate lesson
    practiceQuestions: number;
    passMark: number; // percent right on the first try to pass a practice
    hintAfter: number; // wrong tries before the answer is shown
    showMoves: boolean; // dots on the squares a picked-up piece can go to
    coordinates: boolean; // letters and numbers around the board
    warnThreats: boolean; // in games: show pieces that are in danger
    warnBlunders: boolean; // in games: ask "are you sure?" before a move that loses a piece
    undo: boolean;
    opponent: "choose" | "auto" | "1" | "2" | "3" | "4";
  };
}

export function mathPreset(age: number): MathSlot[] {
  if (age <= 4)
    return [
      { count: 6, ops: ["+"], operands: 2, max: 3, resultMax: 5, blank: "answer" },
      { count: 4, ops: ["-"], operands: 2, max: 5, resultMax: 5, blank: "answer" },
    ];
  if (age <= 6)
    return [
      { count: 2, ops: ["+"], operands: 2, max: 9, resultMax: 10, blank: "answer" },
      { count: 2, ops: ["-"], operands: 2, max: 10, resultMax: 10, blank: "answer" },
      { count: 2, ops: ["+"], operands: 2, max: 50, resultMax: 99, blank: "answer" },
      { count: 2, ops: ["-"], operands: 2, max: 99, resultMax: 99, blank: "answer" },
      { count: 2, ops: ["+"], operands: 3, max: 9, resultMax: 20, blank: "any" },
    ];
  if (age <= 8)
    return [
      { count: 2, ops: ["+"], operands: 2, max: 20, resultMax: 20, blank: "any" },
      { count: 2, ops: ["-"], operands: 2, max: 20, resultMax: 20, blank: "any" },
      { count: 2, ops: ["+"], operands: 2, max: 99, resultMax: 99, blank: "any" },
      { count: 2, ops: ["-"], operands: 2, max: 99, resultMax: 99, blank: "any" },
      { count: 2, ops: ["+", "-"], operands: 3, max: 30, resultMax: 99, blank: "any" },
    ];
  return [
    { count: 2, ops: ["+", "-"], operands: 2, max: 99, resultMax: 99, blank: "any" },
    { count: 3, ops: ["+", "-"], operands: 2, max: 999, resultMax: 999, blank: "any" },
    { count: 5, ops: ["+", "-"], operands: 3, max: 200, resultMax: 999, blank: "any" },
  ];
}

export function defaultSettings(age: number): Settings {
  const young = age <= 4;
  const early = age <= 6;
  return {
    fadeOpacity: young ? 0.35 : early ? 0.25 : 0.18,
    fontSize: young ? 56 : early ? 44 : age <= 8 ? 36 : 30,
    font: "Andika",
    letterSpacing: young ? 0.12 : 0.06,
    caseMode: young ? "ignore" : early ? "lenient" : "strict",
    punctuationMode: early ? "auto" : "type",
    autoSpace: age <= 7,
    speakLetters: early ? "name" : "off",
    speakWord: true,
    rereadSentence: age <= 8,
    hintAfter: young ? 1 : early ? 2 : 3,
    keyboard: age <= 8 ? "highlight" : "show",
    voice: "",
    rate: young ? 140 : early ? 155 : 175,
    karaoke: true,
    dictation: false,
    ai: {
      sentences: young ? 1 : early ? 3 : age <= 8 ? 5 : 7,
      maxWordLength: young ? 4 : early ? 6 : age <= 8 ? 9 : 14,
      topics: "animals, family, space, the beach, dinosaurs, friends",
      sightWords: early ? "the, and, is, it, we, see, can, my, a, to, you, said, like, play" : "",
      includeName: false, // the name would be sent to the AI service, so a parent has to opt in
      trickyWords: "",
    },
    math: {
      slots: mathPreset(age),
      shuffle: false,
      dotsMode: young,
      helperAfter: young ? 1 : 2,
    },
    puzzle: {
      ghostOpacity: young ? 0.35 : early ? 0.25 : age <= 8 ? 0.12 : 0,
      snapTolerance: young ? 0.6 : early ? 0.45 : 0.3,
      shape: young ? "square" : "jigsaw",
    },
    games: {
      dressUp: true,
      unlockAfterLearning: true,
      dailyMinutes: 0,
    },
    chess: {
      enabled: true,
      unlockAfterLearning: false,
      dailyMinutes: 0,
      voice: true,
      sounds: true,
      order: "free",
      gamesAfterLessons: false,
      practiceQuestions: young ? 5 : early ? 6 : 8,
      passMark: young ? 50 : early ? 60 : 70,
      hintAfter: early ? 2 : 3,
      showMoves: true,
      coordinates: true,
      warnThreats: true,
      warnBlunders: true,
      undo: true,
      opponent: "choose",
    },
  };
}

/** Deep-merge saved settings over defaults so new settings keys get sane values. */
export function mergeSettings(age: number, saved: unknown): Settings {
  const d = defaultSettings(age);
  if (!saved || typeof saved !== "object") return d;
  const s = saved as Partial<Settings>;
  // Older profiles may have the removed "phonics" (letter sound) option; it now means letter names.
  if ((s.speakLetters as string) === "phonics") s.speakLetters = "name";
  return {
    ...d,
    ...s,
    ai: { ...d.ai, ...(s.ai ?? {}) },
    math: { ...d.math, ...(s.math ?? {}), slots: s.math?.slots?.length ? s.math.slots : d.math.slots },
    puzzle: { ...d.puzzle, ...(s.puzzle ?? {}) },
    games: { ...d.games, ...(s.games ?? {}) },
    chess: { ...d.chess, ...(s.chess ?? {}) },
  };
}
