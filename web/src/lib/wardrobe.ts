// Dress Up: original, code-drawn dolls and their wardrobe. Shared by the client (drawing) and the server
// (validating saved looks), so it must stay free of DOM code. Every item is free.
import type { Rng } from "./mathGen";
import {
  P, line, C, E, star, heart, flower, wave, GOLD, mirror, lg, fabric, satin, goldGrad, sparkle, sparkles, gem, bow, tutu, shade, hairCap, ruffle, bodice, pair,
  HEX, BODICE, SHOE, SK_A, SK_BALL, hwA, hwBall,
} from "./drawKit";
import { characterById, drawArms, drawBody, drawHead, bodyFit, headFit, fitView, type Character } from "./characters";
import { CHARACTER_ITEMS } from "./characterWardrobe";

export const SLOTS = ["background", "hair", "dress", "top", "bottom", "shoes", "crown", "earrings", "necklace", "handheld"] as const;
export type Slot = (typeof SLOTS)[number];

/** Drawing order, back to front. An item can draw into several layers (e.g. hair behind and in front of the face). */
export const LAYERS = ["bg", "back", "hairBack", "body", "shoes", "bottom", "top", "dress", "arms", "sleeves", "necklace", "head", "hairFront", "earrings", "crown", "handheld"] as const;
export type Layer = (typeof LAYERS)[number];
/** Layers that follow the character's head; the others (except the background) follow the body. */
const HEAD_LAYERS: Layer[] = ["hairBack", "head", "hairFront", "earrings", "crown"];
const HEAD_SLOTS: Slot[] = ["hair", "crown", "earrings"];

export interface Worn {
  id: string;
  color: string;
}
export interface Look {
  /** Which doll wears it, see characters.ts. */
  character: string;
  skin: string;
  eyes: string;
  lips: string;
  items: Partial<Record<Slot, Worn>>;
}
type Draw = (c: string, look: Look) => string;
export interface Item {
  id: string;
  slot: Slot;
  name: string;
  /** false = fixed colors, the palette is hidden. */
  colorable?: boolean;
  color: string;
  /** Where to crop its wardrobe thumbnail, if not the slot's usual area. */
  view?: string;
  layers: Partial<Record<Layer, Draw>>;
}

export const SKIN_TONES = ["#ffe0c7", "#f6c9a4", "#e8b088", "#c98c5f", "#a0663f", "#6f4329"];
export const EYE_COLORS = ["#4a3324", "#3b7dd8", "#3d9a5b", "#7a5230", "#6b4fbf", "#333333", "#68727f", "#1f8f7a"];
export const LIP_COLORS = ["#d94f7a", "#e8364f", "#c96b6b", "#f08aa8", "#a8325e", "#b5654a"];
export const HAIR_COLORS = ["#f2d16b", "#c98b3d", "#8a5a32", "#3a2a22", "#c8562b", "#ff8fc7", "#7fb3ff", "#b38cff", "#eeeeee", "#c8461e", "#e9b96a", "#cbb59c", "#f3dfa2", "#f2a95c", "#8fcabd", "#eea678"];
export const CLOTH_COLORS = ["#ff6fae", "#ff5252", "#ffa64d", "#ffd84d", "#6fdc8c", "#4dc3ff", "#7c5cff", "#c77dff", "#ffffff", "#3a3550", "#d81b4a", "#a4e4da"];
export const palette = (item: Item) => (item.slot === "hair" ? HAIR_COLORS : CLOTH_COLORS);

// ---------- the wardrobe ----------
const HAIR: Item[] = [
  {
    id: "hair-long", slot: "hair", name: "Glam waves", color: "#f2d16b",
    layers: {
      hairBack: (c) =>
        P("M158,100 Q150,40 200,40 Q250,40 242,100 Q258,150 250,200 Q266,240 252,280 Q262,300 244,318 Q232,290 236,262 Q222,236 232,200 L168,200 Q178,236 164,262 Q168,290 156,318 Q138,300 148,280 Q134,240 150,200 Q142,150 158,100Z", c) +
        line("M150,210 Q140,240 152,270 M250,210 Q260,240 248,270", shade(c, -0.25), 2, 'opacity=".6"'),
      hairFront: (c) => {
        const curl = P("M161,96 Q150,130 158,168 Q150,196 160,216 Q171,190 166,160 Q172,128 166,100Z", c);
        return P("M161,104 Q154,46 204,44 Q246,46 240,100 Q238,76 222,66 Q204,82 178,84 Q166,90 161,104Z", c) + curl + mirror(curl) +
          line("M176,60 Q196,50 220,56", shade(c, 0.4), 3, 'opacity=".75"') + line("M156,132 Q152,160 158,190", shade(c, 0.4), 2, 'opacity=".6"');
      },
    },
  },
  {
    id: "hair-curly", slot: "hair", name: "Big curls", color: "#3a2a22",
    layers: {
      hairBack: (c) =>
        hairCap(c) +
        [[150, 70, 20], [250, 70, 20], [142, 110, 22], [258, 110, 22], [142, 150, 22], [258, 150, 22], [144, 190, 21], [256, 190, 21], [148, 230, 20], [252, 230, 20], [154, 266, 18], [246, 266, 18], [200, 40, 22], [174, 46, 20], [226, 46, 20]]
          .map(([x, y, r]) => C(x, y, r, c) + line(`M${x - r * 0.5},${y - r * 0.3} Q${x},${y - r * 0.8} ${x + r * 0.5},${y - r * 0.3}`, shade(c, 0.35), 2, 'opacity=".7"'))
          .join(""),
      hairFront: (c) => [[164, 74, 14], [184, 60, 14], [206, 58, 14], [228, 64, 14], [242, 82, 13], [160, 94, 12]].map(([x, y, r]) => C(x, y, r, c) + line(`M${x - 6},${y - 4} Q${x},${y - 10} ${x + 6},${y - 4}`, shade(c, 0.35), 2)).join(""),
    },
  },
  {
    id: "hair-pony", slot: "hair", name: "High ponytail", color: "#c8562b",
    layers: {
      hairBack: (c) => hairCap(c) + P("M222,52 Q292,40 282,130 Q276,190 296,250 Q300,292 276,312 Q286,262 262,220 Q246,170 258,120 Q262,82 226,70Z", c) + line("M270,90 Q280,160 274,220 Q282,260 280,290", shade(c, 0.35), 2.5, 'opacity=".6"'),
      hairFront: (c) => P("M161,106 Q158,50 200,46 Q242,50 239,106 Q236,72 200,62 Q170,66 161,106Z", c) + line("M180,56 Q200,50 222,56", shade(c, 0.4), 3, 'opacity=".7"') + bow(226, 54, 0.8, "#ff6fae"),
    },
  },
  {
    id: "hair-braids", slot: "hair", name: "Side braid", color: "#8a5a32",
    layers: {
      hairBack: (c) => hairCap(c),
      hairFront: (c) =>
        P("M161,106 Q158,48 206,46 Q244,50 239,106 Q234,74 210,64 Q184,80 161,106Z", c) + line("M178,58 Q198,50 220,54", shade(c, 0.4), 3, 'opacity=".7"') +
        [[166, 140], [164, 162], [165, 184], [168, 206], [171, 228], [173, 250], [175, 272]].map(([x, y]) => E(x, y, 12, 12, c, `stroke="${shade(c, -0.25)}" stroke-width="1.5"`) + line(`M${x - 7},${y - 3} Q${x},${y + 4} ${x + 7},${y - 3}`, shade(c, 0.35), 1.5)).join("") +
        P("M170,284 Q176,300 172,316 Q180,302 182,284Z", c) + bow(176, 284, 0.7, "#ff6fae"),
    },
  },
  {
    id: "hair-bun", slot: "hair", name: "Elegant updo", color: "#3a2a22",
    layers: {
      hairBack: (c) => hairCap(c) + C(200, 40, 24, c) + line("M184,36 Q200,22 214,34 Q206,50 192,44", shade(c, 0.35), 2.5) + [[180, 32], [220, 32], [200, 18]].map(([x, y]) => C(x, y, 3.2, "#fff", 'stroke="#ddd"')).join(""),
      hairFront: (c) => P("M161,106 Q158,52 200,50 Q242,52 239,106 Q232,70 200,64 Q168,70 161,106Z", c) + line("M178,60 Q200,54 222,60", shade(c, 0.4), 3, 'opacity=".7"') + line("M163,104 Q156,130 166,152", c, 3) + line("M237,104 Q244,130 234,152", c, 3),
    },
  },
  {
    id: "hair-bob", slot: "hair", name: "Sleek bob", color: "#3a2a22",
    layers: {
      hairBack: (c) => P("M156,104 Q150,44 200,42 Q250,44 244,104 L248,160 Q236,170 224,160 L176,160 Q164,170 152,160Z", c),
      hairFront: (c) => P("M161,112 Q158,48 210,46 Q248,52 240,112 Q236,80 214,70 Q190,94 161,112Z", c) + line("M184,56 Q204,50 226,58", shade(c, 0.45), 3, 'opacity=".75"') + line("M156,110 Q154,140 158,160 M244,110 Q246,140 242,160", shade(c, 0.35), 2, 'opacity=".6"'),
    },
  },
  {
    id: "hair-puffs", slot: "hair", name: "Pearl puffs", color: "#ff8fc7",
    layers: {
      hairBack: (c) => hairCap(c) + C(160, 52, 24, c) + C(240, 52, 24, c) + line("M150,40 Q160,32 172,40 M228,40 Q240,32 250,40", shade(c, 0.35), 2.5),
      hairFront: (c) => P("M161,106 Q158,52 200,50 Q242,52 239,106 Q224,72 200,68 Q176,72 161,106Z", c) + [[176, 68], [182, 74], [218, 74], [224, 68]].map(([x, y]) => C(x, y, 3, "#fff", 'stroke="#ddd"')).join(""),
    },
  },
  {
    id: "hair-royal", slot: "hair", name: "Royal long hair", color: "#3a2a22",
    layers: {
      hairBack: (c) => P("M158,100 Q150,40 200,40 Q250,40 242,100 L260,384 Q200,396 140,384Z", c) + line("M150,200 L146,370 M250,200 L254,370", shade(c, 0.35), 3, 'opacity=".5"'),
      hairFront: (c) => {
        const strand = P("M161,100 Q154,180 160,262 L172,258 Q166,180 168,104Z", c);
        return P("M161,106 Q156,44 200,44 Q244,44 239,106 Q232,66 200,54 Q168,66 161,106Z", c) + line("M200,44 L200,56", shade(c, -0.3), 1.5) + strand + mirror(strand) + line("M178,52 Q186,48 194,48 M206,48 Q214,48 222,52", shade(c, 0.45), 2.5, 'opacity=".8"');
      },
    },
  },
];

const neckGems = (c: string) => [[176, 205], [188, 201], [200, 208], [212, 201], [224, 205]].map(([x, y]) => gem(x, y, 2.6, c)).join("");
const DRESSES: Item[] = [
  {
    id: "dress-ballgown", slot: "dress", name: "Ball gown", color: "#ff6fae",
    layers: {
      dress: (c) =>
        fabric("dg", c) + satin("ds") +
        P(SK_BALL, "url(#dg)") + P(SK_BALL, "url(#ds)") +
        ruffle(hwBall, 420, c) + ruffle(hwBall, 510, c, 12) + line(wave(58, 342, 606, 14, 16), shade(c, 0.5), 9) +
        [-0.62, 0.62].map((k) => bow(200 + hwBall(420) * k, 420, 0.9, shade(c, -0.15))).join("") + [-0.7, 0, 0.7].map((k) => bow(200 + hwBall(510) * k, 510, 0.8, shade(c, -0.15))).join("") +
        sparkles([[150, 360], [250, 380], [120, 470], [280, 460], [200, 450], [100, 560], [300, 570], [170, 560], [230, 590]]) +
        bodice(c) + neckGems("#fff") + P("M180,262 Q200,268 220,262 L220,272 Q200,278 180,272Z", shade(c, -0.2)) + gem(200, 270, 5, "#fff"),
      sleeves: (c) => E(164, 197, 16, 10, shade(c, 0.55), 'opacity=".9"') + E(236, 197, 16, 10, shade(c, 0.55), 'opacity=".9"'),
    },
  },
  {
    id: "dress-princess", slot: "dress", name: "Princess gown", color: "#4dc3ff",
    layers: {
      back: () => mirror(P("M160,190 Q120,380 98,606 L132,606 Q152,380 172,200Z", "#fff", 'opacity=".35"')) + P("M160,190 Q120,380 98,606 L132,606 Q152,380 172,200Z", "#fff", 'opacity=".35"'),
      dress: (c) =>
        fabric("dg", c) + satin("ds") + P(SK_A, "url(#dg)") + P(SK_A, "url(#ds)") +
        P("M180,262 L220,262 Q262,380 284,606 Q244,598 200,612 Q156,598 116,606 Q138,380 180,262Z", "#fff", 'opacity=".2"') +
        sparkles([[170, 320], [230, 340], [150, 400], [250, 420], [200, 380], [130, 500], [270, 510], [200, 480], [160, 570], [240, 580], [110, 590], [290, 595]], 5) +
        line(wave(88, 312, 607, 11, 12), GOLD, 3) + bodice(c) + neckGems(shade(c, 0.5)) + `<path d="M180,264 Q200,286 220,264" fill="none" stroke="${GOLD}" stroke-width="2.5"/>` + gem(200, 276, 4.5, shade(c, 0.6)),
      sleeves: (c) => E(163, 195, 17, 13, shade(c, 0.3)) + E(237, 195, 17, 13, shade(c, 0.3)) + line("M150,195 Q163,188 176,195 M224,195 Q237,188 250,195", "#fff", 1.5, 'opacity=".7"'),
    },
  },
  {
    id: "dress-tutu", slot: "dress", name: "Sparkle party dress", color: "#c77dff",
    layers: {
      dress: (c) =>
        fabric("dg", c) + satin("ds") +
        P(tutu(264, 22, 404, 96, 10), shade(c, 0.5), 'opacity=".9"') + P(tutu(264, 22, 390, 84, 9), c) + P(tutu(264, 22, 372, 70, 8), shade(c, 0.25)) +
        Array.from({ length: 18 }, (_, i) => C(150 + ((i * 37) % 100), 290 + ((i * 23) % 90), 1.8, "#fff", 'opacity=".9"')).join("") +
        bodice(c) + Array.from({ length: 14 }, (_, i) => C(180 + ((i * 13) % 40), 212 + ((i * 17) % 52), 1.4, "#fff", 'opacity=".85"')).join("") + bow(222, 266, 1, shade(c, -0.25)),
    },
  },
  {
    id: "dress-mermaid", slot: "dress", name: "Mermaid gown", color: "#3fc9a8",
    layers: {
      dress: (c) => {
        const d = shade(c, -0.25);
        const sk = "M180,262 L220,262 Q236,300 232,340 Q226,420 222,470 Q262,540 302,612 Q200,632 98,612 Q138,540 178,470 Q174,420 168,340 Q164,300 180,262Z";
        const scales = [280, 300, 320, 340, 360, 380, 400, 420, 440, 460].flatMap((y, r) => [0, 1, 2, 3].map((i) => line(`M${176 + i * 12 + (r % 2) * 6},${y} q6,8 12,0`, d, 1.3, 'opacity=".7"'))).join("");
        return lg("dg", [[0, shade(c, 0.4)], [0.6, c], [1, shade(c, -0.35)]]) + satin("ds") + P(sk, "url(#dg)") + P(sk, "url(#ds)") + scales +
          line(wave(118, 282, 540, 7, 12), shade(c, 0.5), 5) + line(wave(98, 302, 612, 9, 14), shade(c, 0.55), 7) +
          sparkles([[186, 300], [214, 360], [194, 420], [150, 570], [250, 575], [200, 520]], 4) +
          P("M164,210 Q172,196 184,200 Q192,192 200,204 Q208,192 216,200 Q228,196 236,210 L234,214 Q226,240 220,268 L180,268 Q174,240 166,214Z", shade(c, 0.45)) +
          line("M182,202 L190,226 M200,206 L200,230 M218,202 L210,226", "#fff", 1.2, 'opacity=".7"');
      },
    },
  },
  {
    id: "dress-starry", slot: "dress", name: "Starry night gown", color: "#3b3f8f",
    layers: {
      dress: (c) =>
        lg("dg", [[0, shade(c, 0.3)], [0.5, c], [1, shade(c, -0.3)]]) + satin("ds") +
        P(SK_A, "url(#dg)", `stroke="${shade(c, 0.6)}" stroke-width="2"`) + P(SK_A, "url(#ds)") +
        Array.from({ length: 40 }, (_, i) => C(200 + (((i * 53) % 180) - 90) * (0.3 + ((i * 7) % 10) / 14), 300 + ((i * 41) % 300), 0.9 + (i % 3) * 0.4, "#fff", 'opacity=".7"')).join("") +
        [[150, 400], [215, 360], [250, 450], [180, 470], [130, 530], [225, 530], [275, 560], [195, 580], [165, 425], [240, 400], [110, 590], [290, 596]].map(([x, y], i) => star(x, y, 5 + (i % 3) * 3, GOLD)).join("") +
        sparkles([[200, 320], [170, 350], [235, 480], [150, 560], [260, 600]], 4) +
        bodice(c) + star(200, 236, 9, GOLD) + neckGems("#fff6c9"),
      sleeves: (c) => E(163, 196, 15, 10, shade(c, 0.45), 'opacity=".8"') + E(237, 196, 15, 10, shade(c, 0.45), 'opacity=".8"'),
    },
  },
  {
    id: "dress-rainbow", slot: "dress", name: "Rainbow ruffle gown", color: "#ffffff", colorable: false,
    layers: {
      dress: () => {
        const bands = ["#ff5252", "#ffa64d", "#ffd84d", "#6fdc8c", "#4dc3ff", "#7c5cff", "#c77dff"];
        const h = 50;
        return satin("ds") + `<clipPath id="rb"><path d="${SK_A}"/></clipPath><g clip-path="url(#rb)">${bands.map((b, i) => `<rect x="80" y="${262 + i * h}" width="240" height="${h + 2}" fill="${b}"/>`).join("")}</g>` +
          bands.slice(1).map((_, i) => line(wave(200 - hwA(262 + (i + 1) * h), 200 + hwA(262 + (i + 1) * h), 262 + (i + 1) * h, 8, 10), "#fff", 3, 'opacity=".8"')).join("") +
          line(wave(88, 312, 607, 11, 12), "#fff", 5) + P(SK_A, "url(#ds)") + P(BODICE, "#fff") + P(BODICE, "url(#ds)") + heart(200, 236, 1.6, "#ff5252") + neckGems("#c77dff");
      },
    },
  },
  {
    id: "dress-royal", slot: "dress", name: "Royal gown and cape", color: "#7c5cff",
    layers: {
      back: (c) => lg("cg", [[0, shade(c, -0.1)], [1, shade(c, -0.45)]]) + P("M160,186 Q110,400 66,622 Q200,642 334,622 Q290,400 240,186Z", "url(#cg)") + line("M66,622 Q200,642 334,622", "#fff", 8) + [90, 130, 170, 210, 250, 290].map((x) => C(x, 628, 1.6, "#222")).join(""),
      dress: (c) =>
        fabric("dg", c) + satin("ds") + goldGrad + P(SK_A, "url(#dg)") + P(SK_A, "url(#ds)") +
        P("M192,268 L208,268 L226,610 L174,610Z", "url(#gg)", 'opacity=".9"') +
        [330, 390, 450, 510, 570].map((y) => line(`M200,${y} q-10,-10 -18,0 q8,10 18,0 q10,-10 18,0 q-8,10 -18,0`, shade(c, -0.25), 1.5)).join("") +
        line(wave(88, 312, 607, 11, 10), GOLD, 4) + bodice(c) + P("M180,262 Q200,268 220,262 L220,272 Q200,278 180,272Z", "url(#gg)") + gem(200, 270, 5, "#ff5252") + neckGems(GOLD),
      sleeves: () => P("M156,190 Q178,208 200,198 Q222,208 244,190 Q222,176 200,182 Q178,176 156,190Z", "#fff") + [[170, 190], [186, 196], [214, 196], [230, 190]].map(([x, y]) => line(`M${x},${y - 2} L${x},${y + 2}`, "#222", 1.6)).join(""),
    },
  },
  {
    id: "dress-rose", slot: "dress", name: "Rose petal gown", color: "#ff5252",
    layers: {
      dress: (c) => {
        let petals = "";
        for (let r = 4; r >= 0; r--) {
          const y = 320 + r * 70;
          const n = 4 + r * 2;
          const hw = hwBall(y + 30);
          for (let i = 0; i < n; i++) {
            const x = 200 - hw + ((i + 0.5) * hw * 2) / n;
            const rx = (hw / n) * 1.35;
            const py = y + 20;
            petals += P(`M${x},${py - 46} Q${x + rx * 1.4},${py - 18} ${x + rx * 0.8},${py + 28} Q${x},${py + 46} ${x - rx * 0.8},${py + 28} Q${x - rx * 1.4},${py - 18} ${x},${py - 46}Z`, shade(c, 0.25 - r * 0.1), `stroke="${shade(c, -0.25)}" stroke-width="1"`) +
              line(`M${x},${py - 30} Q${x + 2},${py} ${x},${py + 28}`, shade(c, 0.45), 1.2, 'opacity=".6"');
          }
        }
        const rose = (x: number, y: number) => C(x, y, 7, shade(c, -0.1)) + line(`M${x - 4},${y} Q${x},${y - 5} ${x + 4},${y} Q${x},${y + 4} ${x - 2},${y}`, shade(c, -0.35), 1.2);
        return fabric("dg", c) + satin("ds") + `<clipPath id="rp"><path d="${SK_BALL}"/></clipPath>` + P(SK_BALL, shade(c, -0.2)) + `<g clip-path="url(#rp)">${petals}</g>` +
          bodice(c) + rose(184, 266) + rose(200, 270) + rose(216, 266) + E(174, 270, 6, 3, "#3a9d3a") + E(226, 270, 6, 3, "#3a9d3a");
      },
      sleeves: (c) => E(164, 197, 15, 10, shade(c, 0.4)) + E(236, 197, 15, 10, shade(c, 0.4)),
    },
  },
  {
    id: "dress-gold", slot: "dress", name: "Golden gala gown", color: "#ffd84d",
    layers: {
      back: (c) => lg("tr", [[0, shade(c, -0.05)], [1, shade(c, -0.18)]]) + P("M214,300 Q262,450 322,620 Q262,634 206,612Z", "url(#tr)"),
      dress: (c) => {
        const sk = "M180,262 L220,262 Q246,400 262,608 Q200,624 138,608 Q154,400 180,262Z";
        let seq = "";
        for (let y = 276; y < 604; y += 13) {
          const hw = 20 + ((y - 262) / 346) * 42;
          for (let x = 200 - hw + ((y / 13) % 2) * 6; x < 200 + hw; x += 12) seq += C(x, y, 2.1, (x + y) % 5 < 1 ? "#fff" : shade(c, 0.5), 'opacity=".9"');
        }
        return fabric("dg", c) + satin("ds") + P(sk, "url(#dg)") + `<clipPath id="gc"><path d="${sk}"/></clipPath><g clip-path="url(#gc)">${seq}</g>` + P(sk, "url(#ds)") +
          bodice(c) + Array.from({ length: 16 }, (_, i) => C(180 + ((i * 11) % 40), 210 + ((i * 19) % 54), 1.6, "#fff", 'opacity=".9"')).join("") +
          line("M186,204 L194,178 M214,204 L206,178", c, 3) + sparkles([[150, 420], [256, 520], [170, 590], [240, 350]], 6);
      },
    },
  },
];

const TOP = "M158,188 Q160,178 178,176 Q200,190 222,176 Q240,178 242,188 L236,214 Q226,240 220,266 Q226,276 226,284 L174,284 Q174,276 180,266 Q174,240 164,214Z";
const TOPS: Item[] = [
  {
    id: "top-tee", slot: "top", name: "Sparkle tee", color: "#4dc3ff",
    layers: {
      top: (c) => fabric("tg", c) + P(TOP, "url(#tg)") + star(200, 232, 15, GOLD) + sparkles([[200, 232], [184, 214], [218, 252]], 4),
      sleeves: (c) => { const s = P("M160,186 Q148,190 145,222 L164,226 L174,200 Q174,184 160,186Z", c); return s + mirror(s); },
    },
  },
  {
    id: "top-blouse", slot: "top", name: "Ruffle blouse", color: "#ffffff",
    layers: {
      top: (c) => P(TOP, c, `stroke="${shade(c, -0.12)}" stroke-width="1.5"`) + [204, 220, 236, 252].map((y) => line(wave(190, 210, y, 2, 6), shade(c, -0.2), 1.5)).join("") + bow(200, 186, 0.8, "#ff6fae"),
      sleeves: (c) => E(162, 197, 15, 13, c, `stroke="${shade(c, -0.12)}" stroke-width="1.5"`) + E(238, 197, 15, 13, c, `stroke="${shade(c, -0.12)}" stroke-width="1.5"`),
    },
  },
  {
    id: "top-sweater", slot: "top", name: "Cozy sweater", color: "#ffa64d",
    layers: {
      top: (c) => P("M156,190 Q158,176 178,174 Q200,186 222,174 Q242,176 244,190 L238,216 Q230,250 228,292 L172,292 Q170,250 162,216Z", c) + `<rect x="172" y="282" width="56" height="12" rx="4" fill="${shade(c, -0.2)}"/>` + line("M190,200 Q186,240 190,280 M210,200 Q214,240 210,280", shade(c, -0.15), 3) + heart(200, 240, 1.6, shade(c, 0.5)),
      sleeves: (c) => { const s = line("M162,190 Q150,222 148,256", c, 17) + line("M148,256 Q146,290 150,312", c, 14) + line("M150,308 L151,316", shade(c, -0.2), 14); return s + mirror(s); },
    },
  },
  {
    id: "top-heart", slot: "top", name: "Satin bow top", color: "#ff5252",
    layers: {
      top: (c) => fabric("tg", c) + satin("ts") + P("M168,204 Q184,198 200,204 Q216,198 232,204 L234,214 Q226,240 220,266 Q226,276 226,284 L174,284 Q174,276 180,266 Q174,240 166,214Z", "url(#tg)") +
        P("M168,204 Q184,198 200,204 Q216,198 232,204 L234,214 Q226,240 220,266 Q226,276 226,284 L174,284 Q174,276 180,266 Q174,240 166,214Z", "url(#ts)") +
        line("M171,204 L175,180 M229,204 L225,180", c, 3) + bow(200, 206, 1.1, shade(c, 0.4)),
    },
  },
];

const BOTTOMS: Item[] = [
  { id: "bottom-tutu", slot: "bottom", name: "Tutu skirt", color: "#ff6fae", layers: { bottom: (c) => P(tutu(262, 22, 360, 74, 9), shade(c, 0.5), 'opacity=".9"') + P(tutu(262, 22, 346, 62, 8), c) + Array.from({ length: 10 }, (_, i) => C(160 + ((i * 29) % 80), 290 + ((i * 17) % 50), 1.6, "#fff")).join("") },
  },
  {
    id: "bottom-pleated", slot: "bottom", name: "Pleated skirt", color: "#7c5cff",
    layers: { bottom: (c) => P("M178,262 L222,262 L246,368 L154,368Z", c) + [184, 192, 200, 208, 216].map((x, i) => line(`M${x},268 L${162 + (i + 1) * 13},366`, shade(c, -0.22), 1.5)).join("") + `<rect x="177" y="260" width="46" height="9" rx="3" fill="${shade(c, -0.3)}"/>` + C(200, 264.5, 3, GOLD) },
  },
  {
    id: "bottom-long", slot: "bottom", name: "Flowing maxi skirt", color: "#6fdc8c",
    layers: { bottom: (c) => fabric("bgr", c) + P("M178,262 L222,262 Q262,420 278,600 Q200,616 122,600 Q138,420 178,262Z", "url(#bgr)") + line(wave(122, 278, 601, 7, 12), shade(c, 0.5), 6) + flower(172, 440, 6, "#fff") + flower(226, 380, 6, "#fff") + flower(200, 520, 6, "#fff") + flower(150, 560, 5, "#fff") + flower(252, 540, 5, "#fff") },
  },
  {
    id: "bottom-pants", slot: "bottom", name: "Wide-leg trousers", color: "#3b6fd8",
    layers: { bottom: (c) => P("M176,262 L224,262 L230,306 L248,606 L206,606 L201,330 L199,330 L194,606 L152,606 L170,306Z", c) + line("M174,330 L166,600 M226,330 L234,600", shade(c, 0.25), 1.5) + `<rect x="175" y="260" width="50" height="9" rx="3" fill="${shade(c, -0.3)}"/>` + C(200, 264.5, 3, GOLD) },
  },
  {
    id: "bottom-sequin", slot: "bottom", name: "Sequin skirt", color: "#c77dff",
    layers: { bottom: (c) => { const sk = "M178,262 L222,262 L238,352 L162,352Z"; let s = ""; for (let y = 270; y < 352; y += 8) for (let x = 160 + ((y / 8) % 2) * 4; x < 242; x += 8) s += C(x, y, 2.2, (x + y) % 3 ? shade(c, 0.5) : "#fff"); return P(sk, c) + `<clipPath id="sq"><path d="${sk}"/></clipPath><g clip-path="url(#sq)">${s}</g>`; } },
  },
];

const SHOES: Item[] = [
  { id: "shoes-flats", slot: "shoes", name: "Party heels", color: "#ff6fae", layers: { shoes: (c) => pair(P(SHOE, c) + line("M180,592 L190,592", shade(c, -0.25), 1.5) + gem(185, 600, 2.2, "#fff")) } },
  { id: "shoes-boots", slot: "shoes", name: "Knee boots", color: "#8a5a32", view: "130 460 140 160", layers: { shoes: (c) => pair(P("M174,466 L199,466 Q196,540 192,592 L190,612 Q185,618 180,612 L178,592 Q175,540 174,466Z", c) + line("M174,472 L199,472", shade(c, -0.25), 5) + line("M182,490 Q180,540 183,590", shade(c, 0.35), 2, 'opacity=".6"')) } },
  { id: "shoes-sneakers", slot: "shoes", name: "Glitter sneakers", color: "#4dc3ff", layers: { shoes: (c) => pair(P(SHOE, c) + `<rect x="178" y="608" width="14" height="5" rx="2" fill="#fff"/>` + C(183, 596, 1.2, "#fff") + C(188, 601, 1.2, "#fff") + C(184, 604, 1.2, "#fff")) } },
  { id: "shoes-crystal", slot: "shoes", name: "Crystal slippers", color: "#bfe9ff", colorable: false, layers: { shoes: () => pair(P(SHOE, "#bfe9ff", 'opacity=".9" stroke="#fff" stroke-width="1.5"') + sparkle(185, 598, 4)) } },
];

const CROWNS: Item[] = [
  {
    id: "crown-tiara", slot: "crown", name: "Tiara", color: "#ff6fae",
    layers: { crown: (c) => goldGrad + P("M168,72 L176,56 L188,66 L200,38 L212,66 L224,56 L232,72 Q200,62 168,72Z", "url(#gg)", 'stroke="#d49a00" stroke-width="1.2"') + gem(200, 54, 4.2, c) + gem(176, 63, 2.6, c) + gem(224, 63, 2.6, c) + [172, 186, 200, 214, 228].map((x) => C(x, 70, 2, "#fff")).join("") },
  },
  {
    id: "crown-flowers", slot: "crown", name: "Flower crown", color: "#ff8fc7",
    layers: { crown: (c) => [195, 213, 231, 249, 267, 285, 303, 321, 339].map((a) => { const r = (a * Math.PI) / 180; return [200 + Math.cos(r) * 46, 94 + Math.sin(r) * 50]; }).map(([x, y], i) => E(x + 4, y + 4, 5, 2.5, "#5cb85c") + flower(x, y, 5, i % 2 ? c : "#fff")).join("") },
  },
  { id: "crown-bow", slot: "crown", name: "Satin bow", color: "#ff5252", layers: { crown: (c) => bow(232, 56, 1.4, c) } },
  {
    id: "crown-hat", slot: "crown", name: "Garden party hat", color: "#ffd84d",
    layers: { crown: (c) => E(200, 64, 84, 15, c) + P("M158,64 Q158,22 200,20 Q242,22 242,64Z", c) + P("M159,52 Q200,46 241,52 L242,64 Q200,58 158,64Z", "#ff6fae") + flower(236, 54, 6, "#fff") + flower(224, 58, 5, "#ff8fc7") + bow(176, 56, 0.7, "#ff6fae") },
  },
  { id: "crown-cat", slot: "crown", name: "Kitty ears", color: "#3a3550", layers: { crown: (c) => line("M160,84 Q200,30 240,84", c, 5) + pair(P("M164,66 L166,34 L188,54Z", c) + P("M168,60 L169,42 L182,54Z", "#ff9fbf")) } },
  {
    id: "crown-royal", slot: "crown", name: "Star crown", color: "#4dc3ff",
    layers: { crown: (c) => goldGrad + P("M168,76 L166,42 L184,58 L200,26 L216,58 L234,42 L232,76Z", "url(#gg)", 'stroke="#d49a00" stroke-width="1.2"') + star(200, 22, 9, GOLD) + gem(182, 68, 3.5, c) + gem(200, 66, 4.5, "#ff5252") + gem(218, 68, 3.5, c) },
  },
];

const NECKLACES: Item[] = [
  { id: "necklace-pearls", slot: "necklace", name: "Pearls", color: "#ffffff", colorable: false, layers: { necklace: () => Array.from({ length: 11 }, (_, i) => { const t = i / 10; return C(190 + 20 * t, 180 + 44 * t * (1 - t), 1.8, "#fff", 'stroke="#ddd" stroke-width=".6"'); }).join("") } },
  { id: "necklace-heart", slot: "necklace", name: "Heart locket", color: "#ff5252", layers: { necklace: (c) => line("M189,178 Q200,198 211,178", GOLD, 1.2) + heart(200, 199, 0.8, c) } },
  { id: "necklace-gem", slot: "necklace", name: "Magic gem", color: "#7c5cff", layers: { necklace: (c) => line("M189,178 Q200,196 211,178", GOLD, 1.5) + P("M200,194 L206,201 L200,210 L194,201Z", c, `stroke="${GOLD}" stroke-width="1.2"`) + C(198, 199, 1.2, "#fff") } },
];

const HANDHELD: Item[] = [
  { id: "handheld-wand", slot: "handheld", name: "Magic wand", color: "#ffd84d", view: "212 218 104 120", layers: { handheld: (c) => line("M248,322 L280,252", "#d9c2ff", 4) + star(283, 244, 13, c, `stroke="${shade(c, -0.25)}" stroke-width="1.5"`) + sparkles([[302, 230], [268, 226], [296, 264]], 4) } },
  { id: "handheld-bag", slot: "handheld", name: "Little purse", color: "#ff6fae", view: "218 306 72 72", layers: { handheld: (c) => line("M240,344 Q250,318 266,344", GOLD, 1.5) + `<rect x="234" y="340" width="36" height="26" rx="7" fill="${c}"/>` + P("M234,346 Q252,360 270,346 L270,342 Q252,354 234,342Z", shade(c, -0.15)) + gem(252, 352, 3, "#fff") } },
  { id: "handheld-flowers", slot: "handheld", name: "Flower bunch", color: "#ff5252", view: "220 270 70 74", layers: { handheld: (c) => line("M250,326 L258,290 M250,326 L242,292 M250,326 L268,298", "#3a9d3a", 2.5) + flower(258, 286, 6, c) + flower(242, 290, 5.5, "#fff") + flower(269, 296, 5.5, "#ffd84d") + bow(250, 316, 0.6, "#ff6fae") } },
  { id: "handheld-balloon", slot: "handheld", name: "Balloon", color: "#ff5252", view: "200 84 130 260", layers: { handheld: (c) => line("M250,322 Q276,240 290,166", "#777", 1.2) + E(290, 128, 28, 36, c) + P("M286,165 L294,165 L290,158Z", c) + E(281, 114, 6, 10, "#fff", 'opacity=".5"') } },
];

const sky = (top: string, bottom: string) => `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient><rect width="400" height="640" fill="url(#sky)"/>`;
const cloud = (x: number, y: number, s: number) => `<g fill="#fff" transform="translate(${x},${y}) scale(${s})"><ellipse rx="40" ry="20"/><ellipse cx="28" cy="-12" rx="28" ry="22"/><ellipse cx="-26" cy="-6" rx="24" ry="17"/></g>`;
const BACKGROUNDS: Item[] = [
  {
    id: "background-plain", slot: "background", name: "Sparkly color", color: "#ff6fae",
    layers: { bg: (c) => `<rect width="400" height="640" fill="${shade(c, 0.7)}"/>` + [[40, 60], [350, 90], [70, 300], [330, 340], [50, 520], [350, 560], [120, 150], [290, 200]].map(([x, y], i) => (i % 2 ? heart(x, y, 1.6, shade(c, 0.4)) : star(x, y, 10, "#fff"))).join("") + `<rect y="580" width="400" height="60" fill="${shade(c, 0.5)}"/>` },
  },
  {
    id: "background-castle", slot: "background", name: "Castle", color: "#ffffff", colorable: false,
    layers: {
      bg: () => {
        const tower = (x: number) => `<rect x="${x - 26}" y="250" width="52" height="250" fill="#f3e9ff"/>` + P(`M${x - 34},252 L${x},170 L${x + 34},252Z`, "#ff8fc7") + P(`M${x},170 L${x},140 L${x + 20},148 L${x},156`, "#ffd23f");
        return sky("#9fd8ff", "#e8f7ff") + cloud(90, 90, 1) + cloud(320, 60, 0.8) + `<rect x="60" y="300" width="280" height="200" fill="#ece0fb"/>` + [60, 100, 140, 180, 220, 260, 300].map((x) => `<rect x="${x}" y="286" width="22" height="16" fill="#ece0fb"/>`).join("") + tower(60) + tower(340) + P("M175,500 L175,420 Q200,390 225,420 L225,500Z", "#b48ad8") + `<rect y="490" width="400" height="150" fill="#8fd16f"/>` + P("M150,640 L190,490 L210,490 L250,640Z", "#e9d7b5");
      },
    },
  },
  {
    id: "background-garden", slot: "background", name: "Flower garden", color: "#ffffff", colorable: false,
    layers: { bg: () => sky("#bfe8ff", "#f2fbff") + C(330, 80, 36, "#ffd23f") + cloud(90, 110, 0.9) + E(200, 520, 330, 110, "#9be37b") + `<rect y="520" width="400" height="120" fill="#86d466"/>` + [[40, 500, "#ff6fae"], [90, 560, "#ffd84d"], [320, 510, "#c77dff"], [360, 590, "#ff5252"], [60, 610, "#4dc3ff"], [300, 600, "#ffa64d"], [130, 470, "#ff8fc7"], [280, 470, "#fff"]].map(([x, y, col]) => line(`M${x},${y} L${x},${Number(y) + 30}`, "#3a9d3a", 3) + flower(Number(x), Number(y), 9, String(col))).join("") },
  },
  {
    id: "background-beach", slot: "background", name: "Beach", color: "#ffffff", colorable: false,
    layers: { bg: () => sky("#7fd0ff", "#dff4ff") + C(80, 90, 40, "#ffd23f") + cloud(300, 100, 0.9) + `<rect y="380" width="400" height="90" fill="#3fb5e8"/>` + line(wave(0, 400, 400, 8, 8), "#fff", 3, 'opacity=".7"') + P("M0,470 Q200,440 400,470 L400,640 L0,640Z", "#f7dfa5") + star(60, 590, 12, "#ff8a65") + E(340, 600, 18, 10, "#fff", 'stroke="#f0c0d0" stroke-width="3"') },
  },
  {
    id: "background-night", slot: "background", name: "Starry night", color: "#ffffff", colorable: false,
    layers: { bg: () => sky("#1f2357", "#4b3f8f") + C(320, 90, 38, "#fff6c9") + C(305, 80, 34, "#2a2c66") + [[50, 60], [120, 140], [200, 50], [260, 180], [40, 260], [360, 250], [90, 380], [330, 420], [160, 300], [250, 330]].map(([x, y], i) => star(x, y, 4 + (i % 3) * 2, "#fff6c9")).join("") + P("M0,500 Q200,460 400,500 L400,640 L0,640Z", "#2e3a6e") },
  },
  {
    id: "background-ballroom", slot: "background", name: "Ballroom", color: "#ffffff", colorable: false,
    layers: {
      bg: () =>
        `<rect width="400" height="640" fill="#f3d9ff"/>` + [60, 340].map((x) => P(`M${x - 40},460 L${x - 40},220 Q${x},150 ${x + 40},220 L${x + 40},460Z`, "#cfe8ff", 'stroke="#fff" stroke-width="8"')).join("") +
        [130, 270].map((x) => line(`M${x},0 L${x},34`, GOLD, 2) + P(`M${x - 26},40 Q${x},62 ${x + 26},40 L${x + 20},32 L${x - 20},32Z`, GOLD) + [-18, -9, 0, 9, 18].map((d) => C(x + d, 54, 3.2, "#fff")).join("")).join("") +
        `<rect y="460" width="400" height="180" fill="#e7c6a0"/>` + Array.from({ length: 10 }, (_, i) => `<rect x="${i * 40}" y="${460 + (i % 2) * 45}" width="40" height="45" fill="#d6ad80"/><rect x="${i * 40}" y="${550 + (i % 2) * 45}" width="40" height="45" fill="#d6ad80"/>`).join(""),
    },
  },
  {
    id: "background-rainbow", slot: "background", name: "Rainbow sky", color: "#ffffff", colorable: false,
    layers: { bg: () => sky("#fff0f7", "#e9f6ff") + ["#ff5252", "#ffa64d", "#ffd84d", "#6fdc8c", "#4dc3ff", "#7c5cff"].map((col, i) => `<circle cx="200" cy="560" r="${300 - i * 22}" fill="none" stroke="${col}" stroke-width="22"/>`).join("") + cloud(70, 520, 1.4) + cloud(330, 520, 1.4) + `<rect y="560" width="400" height="80" fill="#fff"/>` },
  },
];

export const ITEMS: Item[] = [...BACKGROUNDS, ...HAIR, ...DRESSES, ...TOPS, ...BOTTOMS, ...SHOES, ...CROWNS, ...NECKLACES, ...HANDHELD, ...CHARACTER_ITEMS];
const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
export const itemById = (id: string) => BY_ID.get(id);

/** The tabs a child sees in the wardrobe tray. */
export const TABS: { key: string; label: string; slots: Slot[] }[] = [
  { key: "hair", label: "💇 Hair", slots: ["hair"] },
  { key: "dress", label: "👗 Dresses", slots: ["dress"] },
  { key: "tops", label: "👚 Tops & skirts", slots: ["top", "bottom"] },
  { key: "shoes", label: "👠 Shoes", slots: ["shoes"] },
  { key: "crown", label: "👑 Crowns", slots: ["crown"] },
  { key: "extras", label: "💎 Extras", slots: ["necklace", "earrings", "handheld"] },
  { key: "background", label: "🏰 Places", slots: ["background"] },
];

// ---------- looks ----------
export function defaultLook(): Look {
  return {
    character: "classic",
    skin: SKIN_TONES[1],
    eyes: EYE_COLORS[1],
    lips: LIP_COLORS[0],
    items: {
      background: { id: "background-ballroom", color: "#ffffff" },
      hair: { id: "hair-long", color: "#f2d16b" },
      dress: { id: "dress-ballgown", color: "#ff6fae" },
      shoes: { id: "shoes-flats", color: "#ff6fae" },
      crown: { id: "crown-tiara", color: "#ff6fae" },
      necklace: { id: "necklace-pearls", color: "#ffffff" },
    },
  };
}

/** A character in her own signature outfit. */
export function characterLook(ch: Character, background?: Worn): Look {
  if (ch.id === "classic") {
    const d = defaultLook();
    return background ? { ...d, items: { ...d.items, background } } : d;
  }
  const items: Look["items"] = { background: background ?? { id: "background-plain", color: "#ff6fae" } };
  for (const [slot, [id, color]] of Object.entries(ch.wears)) items[slot as Slot] = { id, color };
  return { character: ch.id, skin: ch.skin, eyes: ch.eyes, lips: ch.lips, items };
}

/** Put an item on, or take it off if it is already worn. A dress replaces top and skirt, and the other way round. */
export function wear(look: Look, item: Item, color?: string): Look {
  const items = { ...look.items };
  if (items[item.slot]?.id === item.id && !color) {
    delete items[item.slot];
    return { ...look, items };
  }
  items[item.slot] = { id: item.id, color: color ?? items[item.slot]?.color ?? item.color };
  if (item.slot === "dress") {
    delete items.top;
    delete items.bottom;
  }
  if (item.slot === "top" || item.slot === "bottom") delete items.dress;
  return { ...look, items };
}

export function randomLook(rng: Rng, base: Look): Look {
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];
  const choose = (slot: Slot) => {
    const options = ITEMS.filter((i) => i.slot === slot);
    if (!options.length) return undefined;
    const it = pick(options);
    return { id: it.id, color: it.colorable === false ? it.color : pick(palette(it)) };
  };
  const items: Look["items"] = {};
  const put = (slot: Slot, chance = 1) => {
    if (rng() < chance) {
      const w = choose(slot);
      if (w) items[slot] = w;
    }
  };
  put("background");
  put("hair");
  if (rng() < 0.6) put("dress");
  else {
    put("top");
    put("bottom");
  }
  put("shoes");
  put("crown", 0.7);
  put("earrings", 0.4);
  put("necklace", 0.5);
  put("handheld", 0.5);
  return { ...base, items };
}

/** Check a look that came from storage or the network; unknown items and bad colors are dropped. */
export function sanitizeLook(x: unknown): Look | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, any>;
  if (!HEX.test(o.skin ?? "") || !HEX.test(o.eyes ?? "")) return null;
  const items: Look["items"] = {};
  for (const slot of SLOTS) {
    const w = o.items?.[slot];
    const it = w && typeof w.id === "string" ? itemById(w.id) : undefined;
    if (it && it.slot === slot && HEX.test(w.color ?? "")) items[slot] = { id: it.id, color: w.color };
  }
  // Looks saved before lipstick or characters existed get the defaults.
  return { character: characterById(o.character).id, skin: o.skin, eyes: o.eyes, lips: HEX.test(o.lips ?? "") ? o.lips : LIP_COLORS[0], items };
}

// ---------- rendering ----------
const THUMB_VIEW: Record<Slot, string> = {
  background: "0 0 400 640",
  hair: "120 14 160 330",
  dress: "50 160 300 480",
  top: "135 165 130 135",
  bottom: "110 250 180 365",
  shoes: "158 570 84 52",
  crown: "145 10 110 85",
  earrings: "150 84 100 72",
  necklace: "172 165 56 56",
  handheld: "205 100 110 280",
};

export function renderDoll(look: Look, opts: { viewBox?: string; noDoll?: boolean } = {}): string {
  const parts: Record<Layer, string[]> = Object.fromEntries(LAYERS.map((l) => [l, []])) as any;
  if (!opts.noDoll) {
    parts.body.push(drawBody(look));
    parts.head.push(drawHead(look));
    parts.arms.push(drawArms(look));
  }
  for (const slot of SLOTS) {
    const w = look.items[slot];
    const it = w && itemById(w.id);
    if (!it || (opts.noDoll && slot !== "background")) continue;
    for (const l of LAYERS) {
      const draw = it.layers[l];
      if (draw) parts[l].push(draw(w.color, look));
    }
  }
  const ch = characterById(look.character);
  const fit = (l: Layer) => (l === "bg" ? "" : HEAD_LAYERS.includes(l) ? headFit(ch) : bodyFit(ch));
  const body = LAYERS.filter((l) => parts[l].length).map((l) => `<g data-l="${l}"${fit(l)}>${parts[l].join("")}</g>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${opts.viewBox ?? "0 0 400 640"}">${body}</svg>`;
}

/** A picture of one item on a plain doll, cropped to where the item sits. */
export function renderItemThumb(item: Item, look: Look, color?: string): string {
  const mine = look.items[item.slot]?.id === item.id ? look.items[item.slot]!.color : undefined;
  const worn = { id: item.id, color: color ?? (item.colorable === false ? item.color : mine ?? item.color) };
  const base: Look = { character: look.character, skin: look.skin, eyes: look.eyes, lips: look.lips, items: { [item.slot]: worn } };
  const view = item.view ?? THUMB_VIEW[item.slot];
  if (item.slot === "background") return renderDoll(base, { viewBox: view, noDoll: true });
  return renderDoll(base, { viewBox: fitView(characterById(look.character), view, HEAD_SLOTS.includes(item.slot)) });
}

export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
