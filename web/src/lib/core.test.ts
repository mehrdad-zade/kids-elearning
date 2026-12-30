import { describe, expect, it } from "vitest";
import { buildModel, judge, isRequired, normalizeText, wordAtProgress, sayChar } from "./textModel";
import { generateSet, generateQuestion, evaluate, seededRng, questionText } from "./mathGen";
import { makePieces, rowCounts } from "./jigsaw";
import { mathPreset, defaultSettings, mergeSettings } from "./settings";
import { ITEMS, LAYERS, SLOTS, defaultLook, itemById, wear, sanitizeLook, randomLook, renderDoll, renderItemThumb, characterLook } from "./wardrobe";
import { CHARACTERS, characterById } from "./characters";

describe("textModel", () => {
  it("normalizes smart punctuation and emoji", () => {
    expect(normalizeText("“Hi” — it’s me… 🐱")).toBe('"Hi" - it\'s me...');
  });
  it("splits words, sentences and piece words", () => {
    const m = buildModel('The cat sat. Is it big? "Yes!" said Sam - happy.');
    expect(m.words.map((w) => w.core)).toEqual(["The", "cat", "sat", "Is", "it", "big", "Yes", "said", "Sam", "", "happy"]);
    expect(m.sentences.map((s) => s.text)).toEqual(["The cat sat.", "Is it big?", '"Yes!"', "said Sam - happy."]);
    expect(m.pieceWords.length).toBe(10); // "-" is not a word
    const yes = m.words[6];
    expect(m.chars[yes.coreEnd - 1].ch).toBe("s");
  });
  it("judges case per mode", () => {
    expect(judge("T", "T", "strict")).toBe("ok");
    expect(judge("T", "t", "strict")).toBe("case-wrong");
    expect(judge("T", "t", "lenient")).toBe("case-ok");
    expect(judge("T", "t", "ignore")).toBe("ok");
    expect(judge("t", "x", "ignore")).toBe("wrong");
    expect(judge(".", ",", "ignore")).toBe("wrong");
  });
  it("knows which chars must be typed", () => {
    const m = buildModel("Hi, Mom.");
    const comma = m.chars.find((c) => c.ch === ",")!;
    const space = m.chars.find((c) => c.kind === "space")!;
    expect(isRequired(comma, "auto", true)).toBe(false);
    expect(isRequired(comma, "type", true)).toBe(true);
    expect(isRequired(space, "type", true)).toBe(false);
    expect(isRequired(space, "type", false)).toBe(true);
  });
  it("karaoke progress walks through words", () => {
    const m = buildModel("I like big red dogs.");
    const s = m.sentences[0];
    expect(wordAtProgress(m, s, 0)).toBe(0);
    expect(wordAtProgress(m, s, 1)).toBe(4);
  });
});

describe("mathGen", () => {
  it("default set for a 6 year old has 10 valid questions in the requested mix", () => {
    const qs = generateSet(mathPreset(6), false, 42);
    expect(qs.length).toBe(10);
    expect(qs.slice(0, 2).every((q) => q.ops[0] === "+" && q.result <= 10)).toBe(true);
    expect(qs.slice(2, 4).every((q) => q.ops[0] === "-" && q.result >= 0)).toBe(true);
    expect(qs.slice(4, 8).every((q) => q.result < 100)).toBe(true);
    expect(qs.slice(8).every((q) => q.terms.length === 3)).toBe(true);
  });
  it("never goes negative, respects limits, and the blank's answer is right", () => {
    const rng = seededRng(7);
    for (const age of [3, 5, 6, 7, 9, 10]) {
      for (const slot of mathPreset(age)) {
        for (let i = 0; i < 300; i++) {
          const q = generateQuestion(slot, rng);
          const ev = evaluate(q.terms, q.ops);
          expect(ev.ok).toBe(true);
          expect(ev.result).toBe(q.result);
          expect(ev.max).toBeLessThanOrEqual(slot.resultMax);
          expect(q.terms.every((t) => t <= slot.max)).toBe(true);
          expect(q.answer).toBe(q.blank === q.terms.length ? q.result : q.terms[q.blank]);
          if (slot.blank === "answer") expect(q.blank).toBe(q.terms.length);
        }
      }
    }
  });
  it("formats questions with a blank", () => {
    const q = { terms: [2, 3, 4], ops: ["+", "+"] as const, result: 9, blank: 1, answer: 3, category: "" };
    expect(questionText(q as any)).toBe("2 + ? + 4 = 9");
  });
});

describe("jigsaw", () => {
  it("makes exactly N pieces for N = 1..60 covering the board", () => {
    for (let n = 1; n <= 60; n++) {
      const pieces = makePieces(n, 800, 600, { seed: n, shape: "jigsaw" });
      expect(pieces.length).toBe(n);
      const area = pieces.reduce((a, p) => a + (p.x1 - p.x0) * (p.y1 - p.y0), 0);
      expect(Math.round(area)).toBe(800 * 600);
      expect(rowCounts(n, 4 / 3).reduce((a, b) => a + b, 0)).toBe(n);
      for (const p of pieces) {
        expect(p.path).toMatch(/^M.*Z$/);
        // outlines must follow edges: no long diagonal jumps between consecutive points
        const pts = p.path.slice(1, -1).split("L").map((s) => s.split(",").map(Number));
        pts.push(pts[0]);
        for (let i = 1; i < pts.length; i++) {
          const dx = Math.abs(pts[i][0] - pts[i - 1][0]);
          const dy = Math.abs(pts[i][1] - pts[i - 1][1]);
          expect(dx > 20 && dy > 20).toBe(false);
        }
      }
    }
  });
});

describe("letter speech", () => {
  it("says letter names, never sounds", () => {
    expect(sayChar("b")).toBe("bee");
    expect(sayChar("A")).toBe("big ay");
    expect(sayChar("?")).toBe("question mark");
  });
  it("old phonics setting becomes letter names", () => {
    expect(mergeSettings(6, { speakLetters: "phonics" }).speakLetters).toBe("name");
  });
});

describe("settings", () => {
  it("merges saved settings over age defaults", () => {
    const s = mergeSettings(6, { fontSize: 50, ai: { sentences: 2 } });
    expect(s.fontSize).toBe(50);
    expect(s.ai.sentences).toBe(2);
    expect(s.ai.topics).toBe(defaultSettings(6).ai.topics);
    expect(s.math.slots.reduce((a, x) => a + x.count, 0)).toBe(10);
  });
});

describe("games settings", () => {
  it("old profiles without games settings get Dress Up on with no limit", () => {
    const s = mergeSettings(6, { fontSize: 40 });
    expect(s.games).toEqual({ dressUp: true, unlockAfterLearning: true, dailyMinutes: 0 });
    expect(s.fontSize).toBe(40);
  });
  it("keeps a parent's choice to hide Dress Up", () => {
    expect(mergeSettings(6, { games: { dressUp: false } }).games).toEqual({ dressUp: false, unlockAfterLearning: true, dailyMinutes: 0 });
  });
});

describe("wardrobe", () => {
  it("has unique ids and only known slots and layers", () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const i of ITEMS) {
      expect(SLOTS).toContain(i.slot);
      for (const l of Object.keys(i.layers)) expect(LAYERS).toContain(l);
    }
  });
  it("a dress replaces top and skirt, and the other way round", () => {
    let l = defaultLook();
    l = wear(l, itemById("top-tee")!);
    expect(l.items.dress).toBeUndefined();
    l = wear(l, itemById("bottom-tutu")!);
    expect(l.items.top?.id).toBe("top-tee");
    l = wear(l, itemById("dress-tutu")!);
    expect(l.items.top).toBeUndefined();
    expect(l.items.bottom).toBeUndefined();
  });
  it("tapping a worn item takes it off, recoloring keeps it on", () => {
    const tiara = itemById("crown-tiara")!;
    let l = wear(defaultLook(), tiara);
    l = wear(l, tiara, "#123456");
    expect(l.items.crown).toEqual({ id: "crown-tiara", color: "#123456" });
    expect(wear(l, tiara).items.crown).toBeUndefined();
  });
  it("draws layers back to front", () => {
    const svg = renderDoll(defaultLook()); // long hair, ball gown, tiara, pearls, ballroom
    const at = (l: string) => svg.indexOf(`data-l="${l}"`);
    const order = ["bg", "hairBack", "body", "shoes", "dress", "arms", "sleeves", "necklace", "hairFront", "crown"].map(at);
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it("old saved looks without lipstick still load", () => {
    const l = sanitizeLook({ skin: "#ffe0c7", eyes: "#000000", items: { hair: { id: "hair-bob", color: "#3a2a22" } } });
    expect(l!.lips).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("looks saved before characters existed keep the classic doll", () => {
    expect(sanitizeLook({ skin: "#ffe0c7", eyes: "#000000", items: {} })!.character).toBe("classic");
    expect(sanitizeLook({ character: "nope", skin: "#ffe0c7", eyes: "#000000", items: {} })!.character).toBe("classic");
  });
  it("every character's signature outfit exists and survives saving", () => {
    for (const ch of CHARACTERS) {
      for (const [slot, [id]] of Object.entries(ch.wears)) expect(itemById(id)?.slot, id).toBe(slot);
      const l = characterLook(ch);
      expect(sanitizeLook(l)).toEqual(l);
    }
  });
  it("clothes move with the body and hair with the head", () => {
    const svg = renderDoll(characterLook(characterById("holly")));
    const fit = (l: string) => svg.match(new RegExp(`data-l="${l}" transform="([^"]+)"`))?.[1];
    expect(fit("body")).toBeTruthy();
    for (const l of ["shoes", "bottom", "top", "arms", "sleeves"]) expect(fit(l)).toBe(fit("body"));
    expect(fit("head")).not.toBe(fit("body"));
    for (const l of ["hairBack", "hairFront", "crown"]) expect(fit(l)).toBe(fit("head"));
  });
  it("cleans looks from storage", () => {
    expect(sanitizeLook(null)).toBeNull();
    expect(sanitizeLook({ skin: "red", eyes: "#000000", items: {} })).toBeNull();
    const l = sanitizeLook({ skin: "#ffe0c7", eyes: "#000000", items: { hair: { id: "hair-bob", color: "#3a2a22" }, crown: { id: "dress-tutu", color: "#ffffff" }, top: { id: "nope", color: "#ffffff" }, shoes: { id: "shoes-boots", color: "<script>" } } });
    expect(l!.items).toEqual({ hair: { id: "hair-bob", color: "#3a2a22" } });
  });
  it("random looks are valid and every item renders", () => {
    const rng = seededRng(3);
    for (let i = 0; i < 50; i++) {
      const l = randomLook(rng, defaultLook());
      expect(sanitizeLook(l)).toEqual(l);
      expect(!(l.items.dress && (l.items.top || l.items.bottom))).toBe(true);
    }
    for (const ch of CHARACTERS) for (const it of ITEMS) {
      const svg = renderItemThumb(it, characterLook(ch));
      expect(svg, it.id).not.toMatch(/NaN|undefined/);
      // a repeated attribute makes the whole picture fail to load
      for (const tag of svg.match(/<[a-zA-Z][^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-zA-Z:-]+)="/g)].map((m) => m[1]);
        expect(new Set(names).size, `${it.id}: ${tag}`).toBe(names.length);
      }
    }
  });
});
