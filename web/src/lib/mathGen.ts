import type { MathSlot, Op } from "./settings";

export interface Question {
  terms: number[];
  ops: Op[]; // ops[i] sits between terms[i] and terms[i+1]
  result: number;
  blank: number; // 0..terms.length-1 = that term is hidden, terms.length = result hidden
  answer: number;
  category: string;
}

export type Rng = () => number;

export function seededRng(seed: number): Rng {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randInt = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

export function slotLabel(s: MathSlot): string {
  const op = s.ops.length > 1 ? "+/−" : s.ops[0] === "+" ? "add" : "subtract";
  const parts = [`${op} to ${s.resultMax}`];
  if (s.operands === 3) parts.push("3 numbers");
  if (s.blank !== "answer") parts.push("missing number");
  return parts.join(", ");
}

export function evaluate(terms: number[], ops: Op[]): { result: number; ok: boolean; max: number } {
  let v = terms[0];
  let max = v;
  let ok = true;
  for (let i = 0; i < ops.length; i++) {
    v = ops[i] === "+" ? v + terms[i + 1] : v - terms[i + 1];
    if (v < 0) ok = false;
    max = Math.max(max, v);
  }
  return { result: v, ok, max };
}

export function generateQuestion(slot: MathSlot, rng: Rng): Question {
  const n = slot.operands;
  const max = Math.max(1, slot.max);
  const resultMax = Math.max(1, slot.resultMax);
  const lo = max >= 10 ? 1 : 0;
  let best: Question | null = null;
  for (let attempt = 0; attempt < 2000; attempt++) {
    const ops: Op[] = Array.from({ length: n - 1 }, () => slot.ops[randInt(rng, 0, slot.ops.length - 1)] ?? "+");
    const terms = Array.from({ length: n }, () => randInt(rng, lo, max));
    // For bigger number ranges, prefer at least one term of two digits to make it feel "big".
    if (max >= 20 && attempt < 1500 && !terms.some((t) => t >= 10)) continue;
    const { result, ok, max: peak } = evaluate(terms, ops);
    if (!ok || result > resultMax || peak > resultMax) continue;
    if (attempt < 1500 && terms.every((t) => t === 0)) continue;
    best = { terms, ops, result, blank: n, answer: result, category: slotLabel(slot) };
    break;
  }
  if (!best) {
    // Fallback that always satisfies the constraints.
    const terms = Array.from({ length: n }, () => 0);
    terms[0] = Math.min(max, resultMax);
    best = { terms, ops: Array.from({ length: n - 1 }, () => "+" as Op), result: terms[0], blank: n, answer: terms[0], category: slotLabel(slot) };
  }
  const blank = slot.blank === "answer" ? n : slot.blank === "operand" ? randInt(rng, 0, n - 1) : randInt(rng, 0, n);
  best.blank = blank;
  best.answer = blank === n ? best.result : best.terms[blank];
  return best;
}

export function generateSet(slots: MathSlot[], shuffle: boolean, seed = Date.now()): Question[] {
  const rng = seededRng(seed);
  const out: Question[] = [];
  const seen = new Set<string>();
  for (const slot of slots) {
    for (let i = 0; i < slot.count; i++) {
      let q = generateQuestion(slot, rng);
      for (let tries = 0; tries < 20 && seen.has(key(q)); tries++) q = generateQuestion(slot, rng);
      seen.add(key(q));
      out.push(q);
    }
  }
  if (shuffle) {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
  }
  return out;
}

const key = (q: Question) => `${q.terms.join(",")}|${q.ops.join("")}|${q.blank}`;

export function questionText(q: Question, blankText = "?"): string {
  const parts: string[] = [];
  q.terms.forEach((t, i) => {
    if (i > 0) parts.push(q.ops[i - 1] === "+" ? "+" : "−");
    parts.push(i === q.blank ? blankText : String(t));
  });
  parts.push("=", q.blank === q.terms.length ? blankText : String(q.result));
  return parts.join(" ");
}

/** How the question should be read aloud; `solved` fills in the blank. */
export function questionSpeech(q: Question, solved = false): string {
  const parts: string[] = [];
  q.terms.forEach((t, i) => {
    if (i > 0) parts.push(q.ops[i - 1] === "+" ? "plus" : "minus");
    parts.push(i === q.blank && !solved ? "what" : String(t));
  });
  parts.push("equals", q.blank === q.terms.length && !solved ? "what?" : String(q.result));
  return parts.join(" ");
}
