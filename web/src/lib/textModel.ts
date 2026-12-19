// Turns a paragraph into typeable characters, words and sentences, and judges keystrokes.

export type CharKind = "letter" | "digit" | "punct" | "space";

export interface TChar {
  ch: string;
  kind: CharKind;
  index: number;
  wordIndex: number; // -1 for spaces
}

export interface TWord {
  index: number;
  text: string; // token as written, including punctuation
  core: string; // letters/digits part, used for speech and puzzle pieces
  start: number; // first char index (inclusive)
  end: number; // last char index (exclusive)
  coreEnd: number; // index after the last letter/digit
  sentenceIndex: number;
  isWord: boolean; // has letters/digits (earns a puzzle piece)
}

export interface TSentence {
  index: number;
  start: number;
  end: number;
  text: string;
  words: number[];
}

export interface TextModel {
  text: string;
  chars: TChar[];
  words: TWord[];
  sentences: TSentence[];
  pieceWords: number[]; // word indexes that earn a puzzle piece
}

export function normalizeText(raw: string): string {
  return raw
    .replace(/[‘’‚′`]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[–—−]/g, "-")
    .replace(/…/g, "...")
    .replace(/ /g, " ")
    .replace(/[^\x20-\x7E\s]/g, "") // drop emoji and other non-typeable chars
    .replace(/\s+/g, " ")
    .trim();
}

const isLetter = (c: string) => /[A-Za-z]/.test(c);
const isDigit = (c: string) => /[0-9]/.test(c);

export function buildModel(raw: string): TextModel {
  const text = normalizeText(raw);
  const chars: TChar[] = [];
  const words: TWord[] = [];
  const tokens = text.length ? text.split(" ") : [];
  tokens.forEach((tok, ti) => {
    if (ti > 0) chars.push({ ch: " ", kind: "space", index: chars.length, wordIndex: -1 });
    const start = chars.length;
    const wi = words.length;
    let coreEnd = start;
    for (const c of tok) {
      const kind: CharKind = isLetter(c) ? "letter" : isDigit(c) ? "digit" : "punct";
      chars.push({ ch: c, kind, index: chars.length, wordIndex: wi });
      if (kind !== "punct") coreEnd = chars.length;
    }
    const core = tok.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
    words.push({ index: wi, text: tok, core, start, end: chars.length, coreEnd, sentenceIndex: 0, isWord: /[A-Za-z0-9]/.test(tok) });
  });

  // Sentences end at a word whose trailing punctuation contains . ! or ?
  const sentences: TSentence[] = [];
  let cur: number[] = [];
  const flush = () => {
    if (!cur.length) return;
    const s = words[cur[0]].start;
    const e = words[cur[cur.length - 1]].end;
    sentences.push({ index: sentences.length, start: s, end: e, text: text.slice(s, e), words: cur });
    cur = [];
  };
  for (const w of words) {
    w.sentenceIndex = sentences.length;
    cur.push(w.index);
    const trail = w.text.slice(w.core ? w.text.lastIndexOf(w.core) + w.core.length : 0);
    if (/[.!?]/.test(trail)) flush();
  }
  flush();

  return { text, chars, words, sentences, pieceWords: words.filter((w) => w.isWord).map((w) => w.index) };
}

export type CaseMode = "strict" | "lenient" | "ignore";
export type Verdict = "ok" | "case-ok" | "case-wrong" | "wrong";

export function judge(expected: string, typed: string, caseMode: CaseMode): Verdict {
  if (typed === expected) return "ok";
  if (isLetter(expected) && typed.toLowerCase() === expected.toLowerCase()) {
    if (caseMode === "ignore") return "ok";
    if (caseMode === "lenient") return "case-ok";
    return "case-wrong";
  }
  return "wrong";
}

/** Must this char be typed by the child, given settings? */
export function isRequired(c: TChar, punctuationMode: "type" | "auto", autoSpace: boolean): boolean {
  if (c.kind === "space") return !autoSpace;
  if (c.kind === "punct") return punctuationMode === "type";
  return true;
}

export const PUNCT_NAMES: Record<string, string> = {
  ".": "full stop",
  ",": "comma",
  "?": "question mark",
  "!": "exclamation mark",
  "'": "apostrophe",
  '"': "quotation mark",
  ":": "colon",
  ";": "semicolon",
  "-": "dash",
  "(": "open bracket",
  ")": "close bracket",
  " ": "space",
};

// Letter names spelled out so the voice always says the name ("bee"), never the sound ("buh"),
// and never reads a lone "a" as the word "uh".
export const LETTER_NAMES: Record<string, string> = {
  a: "ay", b: "bee", c: "see", d: "dee", e: "ee", f: "eff", g: "jee", h: "aitch", i: "eye", j: "jay",
  k: "kay", l: "el", m: "em", n: "en", o: "oh", p: "pee", q: "cue", r: "ar", s: "ess", t: "tee",
  u: "you", v: "vee", w: "double you", x: "ex", y: "why", z: "zee",
};

/** Text to say for a single character: its name, with "big" for capitals. */
export function sayChar(ch: string): string {
  if (PUNCT_NAMES[ch]) return PUNCT_NAMES[ch];
  if (isLetter(ch)) {
    const lower = ch.toLowerCase();
    const name = LETTER_NAMES[lower] ?? lower;
    return ch !== lower ? `big ${name}` : name;
  }
  return ch;
}

/** Split [0,1] playback progress across words by length, for karaoke highlighting. */
export function wordAtProgress(model: TextModel, sentence: TSentence, progress: number): number {
  const weights = sentence.words.map((wi) => Math.max(1, model.words[wi].core.length) + 1.5);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  const target = Math.max(0, Math.min(0.999, progress)) * total;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target < acc) return sentence.words[i];
  }
  return sentence.words[sentence.words.length - 1];
}
