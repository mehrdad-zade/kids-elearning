// Hair, outfits and accessories made for the characters. Any doll can wear them.
import type { Item } from "./wardrobe";
import { P, line, C, E, flower, mirror, lg, fabric, satin, sparkles, gem, bow, shade, hairCap, bodice, pair, BODICE, SHOE } from "./drawKit";

// ---------- hair ----------
/** Light and dark strands over a hair mass, drawn on both sides. */
const strands = (c: string, light: string, dark: string) =>
  pair(line(dark, shade(c, -0.28), 1.6, 'opacity=".55"') + line(light, shade(c, 0.5), 2, 'opacity=".6"'));
const curl = (x: number, y: number, r: number, c: string) =>
  C(x, y, r, c) + line(`M${x - r * 0.75},${y + r * 0.2} A${r * 0.75},${r * 0.75} 0 1 1 ${x + r * 0.3},${y + r * 0.65} A${r * 0.42},${r * 0.42} 0 1 1 ${x + r * 0.05},${y - r * 0.2}`, shade(c, -0.24), 1.5, 'opacity=".7"') +
  line(`M${x - r * 0.45},${y - r * 0.55} Q${x},${y - r * 0.95} ${x + r * 0.5},${y - r * 0.5}`, shade(c, 0.5), 1.8, 'opacity=".7"');
const hairGrad = (id: string, c: string) => lg(id, [[0, shade(c, 0.22)], [0.45, c], [1, shade(c, -0.14)]]);
/** Parted top with side locks framing the face. */
const parted = (c: string, px = 192) =>
  hairGrad("hf", c) +
  P(`M${px},47 Q157,44 157,98 Q153,122 157,140 Q164,122 163,104 Q168,80 ${px},62Z`, "url(#hf)") +
  P(`M${px - 1},47 Q243,42 243,98 Q247,122 243,140 Q236,122 237,104 Q230,76 ${px - 1},62Z`, "url(#hf)") +
  line(`M${px},50 Q168,56 162,96 M${px - 4},57 Q172,68 165,102`, shade(c, -0.28), 1.3, 'opacity=".5"') +
  line(`M${px + 2},50 Q230,54 238,96 M${px + 6},58 Q226,68 235,102`, shade(c, -0.28), 1.3, 'opacity=".5"') +
  line(`M${px - 8},50 Q166,58 160,92 M${px + 14},50 Q234,58 240,90`, shade(c, 0.55), 2, 'opacity=".65"');

const HAIR: Item[] = [
  {
    id: "hair-straight", slot: "hair", name: "Long and straight", color: "#c8461e",
    layers: {
      hairBack: (c) =>
        hairGrad("hb", c) + P("M157,100 Q148,40 200,40 Q252,40 243,100 Q258,170 266,250 L262,300 L256,284 L250,310 L243,290 L236,306 L228,286 L172,286 L164,306 L157,290 L150,310 L144,284 L138,300 L134,250 Q142,170 157,100Z", "url(#hb)") +
        strands(c, "M150,130 Q144,200 143,270 M158,150 Q154,220 152,292", "M154,130 Q149,200 147,280 M163,160 Q160,220 160,290"),
      hairFront: (c) => {
        const lock = P("M159,92 Q148,160 144,226 L142,268 L149,252 L153,276 L158,254 L163,270 L167,246 Q170,180 162,112Z", "url(#hf)") +
          line("M160,120 Q153,180 151,256 M165,130 Q163,190 160,252", shade(c, -0.28), 1.4, 'opacity=".55"') + line("M157,118 Q150,170 147,236", shade(c, 0.5), 1.8, 'opacity=".55"');
        return hairGrad("hf", c) + lock + mirror(lock) + parted(c, 206);
      },
    },
  },
  {
    id: "hair-waves", slot: "hair", name: "Mermaid waves", color: "#8fcabd",
    layers: {
      hairBack: (c) =>
        hairGrad("hb", c) + pair(curl(130, 262, 13, c) + curl(152, 284, 12, c) + curl(122, 212, 11, c)) +
        P("M157,100 Q150,38 200,38 Q250,38 243,100 C264,122 248,142 262,164 C284,186 262,206 276,232 C288,258 264,262 258,288 C246,292 240,274 226,278 L174,278 C160,274 154,292 142,288 C136,262 112,258 124,232 C138,206 116,186 138,164 C152,142 136,122 157,100Z", "url(#hb)") +
        strands(c, "M152,116 C142,140 156,150 144,170 C124,194 146,208 132,236 M160,170 C146,196 164,214 150,244", "M156,122 C148,142 160,154 150,172 C132,196 152,212 138,242 C134,256 144,264 144,280 M168,180 C156,204 172,224 160,266"),
      hairFront: (c) => {
        const lock = P("M158,100 C146,124 162,142 150,164 C138,186 158,198 148,222 C164,214 168,196 161,180 C156,166 168,152 162,132 Q164,118 163,104Z", "url(#hf)") +
          line("M161,112 C152,130 166,146 156,166 C148,186 162,196 154,212", shade(c, -0.28), 1.4, 'opacity=".55"') + line("M157,112 C149,130 160,144 152,162", shade(c, 0.55), 1.8, 'opacity=".6"');
        return hairGrad("hf", c) + lock + mirror(lock) + parted(c);
      },
    },
  },
  {
    id: "hair-ringlets", slot: "hair", name: "Bouncy ringlets", color: "#e9b96a",
    layers: {
      hairBack: (c) =>
        hairGrad("hb", c) + P("M157,100 Q150,40 200,40 Q250,40 243,100 Q268,140 262,200 L240,230 L160,230 L138,200 Q132,140 157,100Z", "url(#hb)") +
        pair([[140, 146, 14], [130, 170, 15], [150, 176, 14], [126, 197, 15], [148, 204, 15], [130, 224, 14], [152, 230, 14], [140, 248, 12], [160, 250, 11]].map(([x, y, r]) => curl(x, y, r, c)).join("")),
      hairFront: (c) => hairGrad("hf", c) + pair([[158, 146, 9], [152, 162, 10], [159, 179, 10], [151, 196, 9.5]].map(([x, y, r]) => curl(x, y, r, c)).join("")) + parted(c, 184),
    },
  },
  {
    id: "hair-soft", slot: "hair", name: "Swept waves", color: "#cbb59c",
    layers: {
      hairBack: (c) =>
        hairGrad("hb", c) + pair(curl(126, 214, 13, c) + curl(148, 232, 13, c)) +
        P("M157,100 Q150,40 200,40 Q250,40 243,100 C266,124 252,146 266,168 C284,192 270,214 254,226 C244,238 236,226 226,230 L174,230 C164,226 156,238 146,226 C130,214 116,192 134,168 C148,146 134,124 157,100Z", "url(#hb)") +
        strands(c, "M152,118 C142,142 156,156 142,176 C130,196 140,206 146,214", "M158,124 C150,146 164,162 152,182 C144,200 154,212 158,222"),
      hairFront: (c) => {
        const lock = P("M158,100 C148,124 162,140 152,160 C144,178 156,188 150,204 C166,196 168,176 163,162 C160,148 167,138 162,122 Q164,112 163,104Z", "url(#hf)") + line("M161,112 C154,130 166,142 158,160 C152,176 162,184 156,196", shade(c, -0.28), 1.4, 'opacity=".55"');
        return hairGrad("hf", c) + lock + mirror(lock) +
          P("M178,50 Q244,36 243,100 Q246,122 243,138 Q238,120 237,104 Q216,96 196,68 Q184,92 160,112 Q154,56 178,50Z", "url(#hf)") +
          line("M180,54 Q206,86 234,98 M188,52 Q214,76 238,90", shade(c, -0.28), 1.3, 'opacity=".5"') + line("M190,64 Q178,86 163,100", shade(c, -0.28), 1.3, 'opacity=".5"') + line("M196,50 Q222,58 238,82 M176,58 Q164,70 162,94", shade(c, 0.55), 2, 'opacity=".65"');
      },
    },
  },
  {
    id: "hair-fluffy", slot: "hair", name: "Fluffy curls", color: "#f2a95c",
    layers: {
      hairBack: (c) =>
        hairCap(c) + E(200, 120, 72, 62, c) +
        [[150, 60, 19], [250, 60, 19], [136, 86, 19], [264, 86, 19], [128, 114, 19], [272, 114, 19], [130, 142, 19], [270, 142, 19], [142, 166, 17], [258, 166, 17], [162, 176, 14], [238, 176, 14], [176, 42, 19], [224, 42, 19], [200, 34, 18]].map(([x, y, r]) => curl(x, y, r, c)).join(""),
      hairFront: (c) =>
        hairGrad("hf", c) + [[156, 116, 10], [153, 136, 10], [244, 116, 10], [247, 136, 10], [160, 154, 9], [240, 154, 9]].map(([x, y, r]) => curl(x, y, r, c)).join("") +
        P("M158,108 Q148,44 204,42 Q252,42 243,108 Q238,92 226,86 Q198,96 178,82 Q172,98 158,108Z", "url(#hf)") +
        line("M166,92 Q168,64 204,54 M182,80 Q196,66 222,64 M200,88 Q218,82 232,86", shade(c, -0.26), 1.4, 'opacity=".55"') + line("M172,70 Q184,54 210,49 M196,78 Q212,70 230,74", shade(c, 0.55), 2.2, 'opacity=".7"'),
    },
  },
];

// ---------- skirts and bodices ----------
const FULL = "M159,187 Q163,179 180,177 Q200,196 220,177 Q237,179 241,187 L236,214 Q226,240 220,268 L180,268 Q174,240 164,214Z";
/** A swingy skirt from the waist to a scalloped, slightly rounded hem at y. */
function swing(y: number, half: number, n: number, depth: number) {
  const mid = 262 + (y - 262) * 0.3;
  const w = (half * 2) / n;
  const hem = (x: number) => y + 12 * (1 - ((x - 200) / half) ** 2);
  let d = `M180,262 L220,262 Q${200 + half * 0.5},${mid} ${200 + half},${y}`;
  for (let i = n - 1; i >= 0; i--) {
    const x = 200 - half + w * i;
    d += ` Q${(x + w / 2).toFixed(1)},${(hem(x + w / 2) + depth).toFixed(1)} ${x.toFixed(1)},${hem(x).toFixed(1)}`;
  }
  return d + ` Q${200 - half * 0.5},${mid} 180,262Z`;
}
/** Soft folds that end between the scallops. */
function folds(y: number, half: number, n: number, c: string) {
  let d = "";
  for (let i = 1; i < n; i++) {
    const k = (i / n) * 2 - 1;
    d += `M${(200 + k * 19).toFixed(1)},268 Q${(200 + k * half * 0.5).toFixed(1)},${262 + (y - 262) * 0.35} ${(200 + k * half).toFixed(1)},${(y + 12 * (1 - k * k)).toFixed(1)} `;
  }
  return line(d, shade(c, -0.25), 1.4, 'opacity=".4"');
}
const skirt = (y: number, half: number, n: number, c: string, fill: string, depth = 14) => P(swing(y, half, n, depth), fill, `stroke="${shade(c, -0.12)}" stroke-width="1"`) + folds(y, half, n, c);
/** White lace dots that follow a hem. */
const hemDots = (y: number, half: number, n: number, up: number, fill = "#fff") =>
  Array.from({ length: n + 1 }, (_, i) => { const k = (i / n) * 2 - 1; return C(+(200 + k * half * 0.93).toFixed(1), +(y - up + 12 * (1 - k * k)).toFixed(1), 1.8, fill, 'opacity=".9"'); }).join("");
const sash = (c: string) => P("M179,258 Q200,264 221,258 L223,273 Q200,280 177,273Z", c) + line("M180,265 Q200,271 220,265", shade(c, -0.25), 1, 'opacity=".6"');
const puff = (c: string) => pair(E(160, 197, 15, 15, c, `stroke="${shade(c, -0.15)}" stroke-width="1"`) + line("M152,188 Q154,198 150,206 M161,184 Q162,198 160,210", shade(c, -0.2), 1, 'opacity=".5"') + line("M147,207 Q158,215 170,210", shade(c, 0.6), 4));
/** Lace band around bare shoulders. */
const laceBand = (c: string) =>
  P("M150,196 Q176,206 200,205 Q224,206 250,196 L252,210 Q226,222 200,221 Q174,222 148,210Z", c, `stroke="${shade(c, -0.14)}" stroke-width="1"`) +
  [152, 164, 176, 188, 200, 212, 224, 236, 248].map((x) => { const y = 219 - Math.abs(x - 200) * 0.18; return C(x, y, 4.5, c, `stroke="${shade(c, -0.14)}" stroke-width=".8"`) + C(x, y, 1.3, shade(c, -0.2)); }).join("");
const spotHeart = (x: number, y: number, s: number, rot: number) =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">` + P("M0,9 C-15,-3 -10,-15 0,-7 C10,-15 15,-3 0,9Z", "#ff5c8a") + P("M0,5 C-8,-2 -6,-9 0,-4 C6,-9 8,-2 0,5Z", "#ff86a8") +
  line("M-11,-2 Q-12,-10 -5,-11 M2,-9 Q9,-13 11,-5 M10,1 Q6,6 2,9 M-3,8 Q-7,5 -9,2", "#2b2230", 3.4) + "</g>";

const DRESSES: Item[] = [
  {
    id: "dress-hearts", slot: "dress", name: "Wild hearts dress", color: "#a4e4da",
    layers: {
      dress: (c) => {
        const d = "M159,187 Q163,179 180,177 Q200,194 220,177 Q237,179 241,187 L236,216 Q230,240 230,262 Q238,300 242,352 Q200,364 158,352 Q162,300 170,262 Q170,240 164,216Z";
        return lg("dg", [[0, shade(c, 0.2)], [1, shade(c, -0.08)]]) + P(d, "url(#dg)") + `<clipPath id="hd"><path d="${d}"/></clipPath><g clip-path="url(#hd)">` +
          [[180, 202, 0.95, -15], [218, 212, 1.05, 12], [194, 236, 1, 8], [224, 250, 0.85, -14], [172, 250, 0.8, 16], [202, 272, 1.1, -10], [176, 294, 1.05, 10], [228, 292, 1, 14], [204, 314, 1.1, 4], [170, 334, 0.95, -12], [232, 336, 1.05, -8]].map(([x, y, s, r]) => spotHeart(x, y, s, r)).join("") +
          "</g>" + line("M180,177 Q200,194 220,177 M158,350 Q200,362 242,350", "#2b2230", 2) + line("M176,262 Q184,268 180,282 M226,264 Q218,270 222,284", shade(c, -0.3), 1.2, 'opacity=".6"');
      },
      sleeves: (c) => pair(P("M161,185 Q149,190 144,220 Q153,226 165,223 L174,200 Q174,184 161,185Z", c) + spotHeart(156, 207, 0.65, -10) + line("M144,220 Q153,226 165,223", "#2b2230", 2)),
    },
  },
  {
    id: "dress-polka", slot: "dress", name: "Polka dot party", color: "#ff6fae",
    layers: {
      dress: (c) => {
        const d = swing(424, 108, 8, 14);
        return fabric("dg", c) + satin("ds") + skirt(434, 112, 9, shade(c, 0.6), shade(c, 0.6)) + skirt(424, 108, 8, c, "url(#dg)") +
          `<clipPath id="pd"><path d="${d}"/></clipPath><g clip-path="url(#pd)">` + Array.from({ length: 70 }, (_, i) => C(92 + (i % 10) * 24 + (Math.floor(i / 10) % 2) * 12, 290 + Math.floor(i / 10) * 22, 2.4, "#fff", 'opacity=".85"')).join("") + "</g>" +
          P(FULL, "url(#dg)") + P(FULL, "url(#ds)") + line("M178,180 Q200,200 222,180", shade(c, 0.65), 6) + bow(200, 200, 0.45, shade(c, -0.25)) + gem(200, 226, 5, "#5fd0d8") + sash(shade(c, -0.28)) + bow(200, 268, 1.25, shade(c, -0.25));
      },
      sleeves: (c) => puff(shade(c, 0.1)),
    },
  },
  {
    id: "dress-lace", slot: "dress", name: "Lace shoulder dress", color: "#d81b4a",
    layers: {
      dress: (c) =>
        lg("dg", [[0, c], [0.35, shade(c, 0.55)], [0.65, shade(c, 0.45)], [1, c]]) + lg("bd", [[0, shade(c, 0.12)], [1, shade(c, -0.15)]]) + satin("ds") +
        skirt(432, 116, 10, shade(c, 0.4), shade(c, 0.35)) + skirt(422, 112, 9, c, "url(#dg)") + hemDots(422, 112, 18, 10) + hemDots(422, 112, 13, 24, shade(c, 0.7)) +
        bodice(c, "url(#bd)") + sash(shade(c, -0.2)),
      sleeves: () => laceBand("#fff1f3"),
    },
  },
  {
    id: "dress-brocade", slot: "dress", name: "Rose brocade dress", color: "#d81b4a",
    layers: {
      dress: (c) =>
        lg("dg", [[0, shade(c, 0.1)], [1, shade(c, -0.2)]]) + lg("wh", [[0, "#fff"], [1, "#e9d3ea"]]) + satin("ds") +
        skirt(446, 104, 9, "#e6cbe4", "url(#wh)") + skirt(400, 108, 5, "#e6cbe4", "url(#wh)", 20) + hemDots(400, 104, 16, 4, shade(c, 0.6)) +
        P("M178,262 L222,262 Q240,284 250,306 Q236,302 230,314 Q214,304 200,316 Q186,304 170,314 Q164,302 150,306 Q160,284 178,262Z", "url(#dg)") + line("M190,270 L180,304 M200,270 L200,310 M210,270 L220,304", shade(c, -0.3), 1.3, 'opacity=".6"') +
        bodice(c) + line("M186,222 q6,-7 9,0 q-1,7 -7,5 M214,222 q-6,-7 -9,0 q1,7 7,5 M189,240 q6,-6 8,1 q-2,6 -6,3 M211,240 q-6,-6 -8,1 q2,6 6,3 M200,218 L200,256", shade(c, 0.55), 1.3),
      sleeves: (c) => laceBand(shade(c, 0.78)),
    },
  },
  {
    id: "dress-petal", slot: "dress", name: "Petal twirl dress", color: "#ff6fae",
    layers: {
      dress: (c) =>
        lg("dg", [[0, shade(c, 0.35)], [1, c]]) + lg("un", [[0, shade(c, -0.25)], [1, shade(c, -0.05)]]) + lg("ov", [[0, shade(c, 0.75)], [1, shade(c, 0.4)]]) + satin("ds") +
        skirt(440, 122, 11, c, "url(#un)") + hemDots(440, 122, 20, 6) + skirt(372, 116, 5, shade(c, 0.4), "url(#ov)", 26) +
        P("M164,206 Q173,193 184,197 Q194,198 200,208 Q206,198 216,197 Q227,193 236,206 L234,214 Q226,240 220,268 L180,268 Q174,240 166,214Z", "url(#dg)") + P(BODICE, "url(#ds)") + line("M172,218 Q200,226 228,218 M176,232 Q200,240 224,232 M179,246 Q200,254 221,246", shade(c, -0.2), 1.2, 'opacity=".5"') +
        sash("#e8364f") + bow(212, 268, 1.1, "#e8364f") + P("M196,266 Q184,258 176,268 Q186,276 196,266Z", "#3a9d3a") + P("M196,268 Q190,280 178,280 Q184,268 196,268Z", "#55b84f"),
      sleeves: (c) => line("M234,216 Q244,222 256,216", shade(c, -0.25), 4) + C(245, 220, 3.4, "#e8364f"),
    },
  },
  {
    id: "dress-buttons", slot: "dress", name: "Pearl button dress", color: "#d81b4a",
    layers: {
      dress: (c) =>
        lg("dg", [[0, shade(c, 0.18)], [1, shade(c, -0.1)]]) + lg("pk", [[0, shade(c, 0.25)], [1, shade(c, 0.7)]]) + satin("ds") +
        skirt(424, 108, 9, shade(c, 0.4), "url(#pk)") + skirt(352, 76, 6, c, "url(#dg)", 12) +
        P(FULL, "url(#dg)") + P(FULL, "url(#ds)") + line("M178,180 Q200,200 222,180", shade(c, 0.65), 6) + line("M193,200 L193,256 M207,200 L207,256", shade(c, -0.25), 1, 'opacity=".6"') +
        [206, 218, 230, 242, 254].map((y) => C(200, y, 2.8, "#fff", 'stroke="#e3c9d2" stroke-width=".8"')).join("") + sash(shade(c, -0.2)) + bow(218, 268, 1.2, shade(c, -0.15)),
      sleeves: (c) => puff(shade(c, 0.55)),
    },
  },
  {
    id: "dress-sweetheart", slot: "dress", name: "Sweetheart dress", color: "#d81b4a",
    layers: {
      dress: (c) =>
        lg("dg", [[0, shade(c, 0.12)], [1, shade(c, -0.12)]]) + lg("pk", [[0, shade(c, 0.35)], [1, shade(c, 0.72)]]) + satin("ds") +
        skirt(440, 104, 9, shade(c, 0.4), "url(#pk)") + line("M190,276 Q176,350 160,440 M212,276 Q226,350 238,440", shade(c, 0.1), 3, 'opacity=".45"') +
        P("M164,206 Q173,193 184,197 Q194,198 200,208 Q206,198 216,197 Q227,193 236,206 L234,214 Q226,240 220,268 L180,268 Q174,240 166,214Z", "url(#dg)") + P(BODICE, "url(#ds)") + sash(shade(c, -0.22)) + bow(200, 268, 0.9, shade(c, -0.18)),
      sleeves: (c) => pair(P("M150,192 Q160,184 170,194 Q176,202 172,212 Q158,216 147,210 Q145,200 150,192Z", shade(c, 0.68)) + line("M152,196 Q160,206 170,206 M148,204 Q158,212 170,211", shade(c, 0.4), 1.2)),
    },
  },
  {
    id: "dress-snow", slot: "dress", name: "Snow sparkle dress", color: "#ffffff",
    layers: {
      dress: (c) =>
        lg("dg", [[0, c], [1, shade(c, -0.08)]]) + satin("ds") + skirt(436, 106, 9, shade(c, -0.1), shade(c, -0.05)) + skirt(418, 100, 8, shade(c, -0.12), "url(#dg)") +
        P("M166,190 Q172,182 182,186 Q200,200 218,186 Q228,182 234,190 L234,214 Q226,240 220,268 L180,268 Q174,240 166,214Z", "url(#dg)", `stroke="${shade(c, -0.12)}" stroke-width="1"`) +
        [[182, 204], [200, 212], [218, 204], [190, 224], [210, 226], [186, 242], [214, 243], [200, 240], [200, 254]].map(([x, y]) => C(x, y, 2.6, "#f3c4d6") + C(x - 0.6, y - 0.6, 1.1, "#fff")).join("") +
        sparkles([[160, 330], [230, 350], [190, 390], [130, 400], [262, 405], [210, 310]], 6, "#f0a9c6") + sash("#f7a3c4") + bow(218, 267, 1.05, "#f48fb6"),
    },
  },
  {
    id: "dress-collar", slot: "dress", name: "Sequin collar dress", color: "#ff6fae",
    layers: {
      dress: (c) =>
        fabric("dg", shade(c, 0.2)) + satin("ds") + skirt(446, 106, 9, c, "url(#dg)") + hemDots(446, 106, 16, 8, "#e8364f") + P(FULL, "url(#dg)") + P(FULL, "url(#ds)") +
        P("M176,178 Q200,196 224,178 Q230,200 200,212 Q170,200 176,178Z", shade(c, 0.65)) +
        [[180, 188], [187, 194], [194, 198], [200, 199], [206, 198], [213, 194], [220, 188], [186, 201], [193, 205], [200, 207], [207, 205], [214, 201]].map(([x, y], i) => C(x, y, 2, i % 2 ? "#fff" : "#c9a2dc")).join("") +
        sash("#d81b4a") + bow(184, 268, 1, "#d81b4a"),
      sleeves: (c) => puff(shade(c, 0.3)),
    },
  },
];

const TOP = "M158,188 Q160,178 178,176 Q200,192 222,176 Q240,178 242,188 L236,214 Q226,240 222,266 Q228,276 228,286 Q200,294 172,286 Q172,276 178,266 Q174,240 164,214Z";
const SEPARATES: Item[] = [
  {
    id: "top-pompom", slot: "top", name: "Pompom jacket", color: "#d81b4a",
    layers: {
      top: (c) =>
        lg("tg", [[0, shade(c, 0.18)], [1, shade(c, -0.12)]]) + P(TOP, "url(#tg)") + line("M182,196 L180,276 M218,196 L220,276 M191,200 L190,284 M209,200 L210,284", shade(c, -0.22), 1.2, 'opacity=".5"') +
        P("M178,176 Q188,190 199,192 L188,204 Q174,196 172,180Z M222,176 Q212,190 201,192 L212,204 Q226,196 228,180Z", shade(c, 0.2), `stroke="${shade(c, -0.2)}" stroke-width="1"`) +
        [206, 226, 246, 266, 284].map((y) => C(200, y, 5, "#fff", 'stroke="#ecd5dc" stroke-width="1" stroke-dasharray="1.5 1.2"')).join(""),
      sleeves: (c) => pair(P("M161,185 Q147,190 143,222 Q154,229 167,224 L174,200 Q174,184 161,185Z", c) + line("M143,222 Q154,229 167,224", shade(c, 0.3), 5)),
    },
  },
  {
    id: "top-sailor", slot: "top", name: "Sailor blouse", color: "#ffffff",
    layers: {
      top: (c) =>
        P(TOP, c, `stroke="${shade(c, -0.14)}" stroke-width="1.2"`) + line("M184,220 Q186,250 182,280 M216,220 Q214,250 218,280", shade(c, -0.14), 1.4) +
        P("M176,176 Q200,196 224,176 L230,196 Q214,208 200,210 Q186,208 170,196Z", "#f9b4cc") + line("M173,193 Q188,204 200,206 Q212,204 227,193", "#fff", 1.6) + bow(200, 206, 0.95, "#d81b4a") + [240, 256, 272].map((y) => C(200, y, 2.2, shade(c, -0.18))).join(""),
      sleeves: (c) => pair(P("M161,185 Q148,190 145,218 Q155,224 166,220 L174,200 Q174,184 161,185Z", c, `stroke="${shade(c, -0.14)}" stroke-width="1.2"`) + line("M145,217 Q155,223 166,219", "#f9b4cc", 3)),
    },
  },
  {
    id: "bottom-ruffles", slot: "bottom", name: "Ruffle layer skirt", color: "#ff6fae",
    layers: { bottom: (c) => lg("bl", [[0, "#fff"], [1, shade(c, 0.6)]]) + skirt(396, 100, 10, shade(c, -0.1), shade(c, -0.12)) + skirt(384, 98, 10, c, shade(c, 0.25)) + skirt(370, 95, 9, shade(c, 0.5), "url(#bl)") },
  },
  {
    id: "bottom-flounce", slot: "bottom", name: "Flounce skirt", color: "#ff6fae",
    layers: { bottom: (c) => fabric("bl", c) + skirt(410, 104, 10, c, shade(c, 0.6)) + skirt(394, 100, 8, c, "url(#bl)", 16) + line("M112,374 Q200,404 288,374", shade(c, 0.65), 3, 'opacity=".8"') + sash("#d81b4a") + bow(182, 270, 0.9, "#d81b4a") },
  },
];

const SHOES: Item[] = [
  { id: "shoes-booties", slot: "shoes", name: "Ankle boots", color: "#d81b4a", view: "148 542 104 82", layers: { shoes: (c) => pair(P("M177,558 L193,558 Q193,580 193,592 L191,612 Q185,618 178,612 L176,592 Q176,576 177,558Z", c) + line("M176,560 Q185,564 194,560", shade(c, 0.4), 4) + line("M181,574 L189,578 M181,582 L189,586", "#fff", 1.4, 'opacity=".8"') + line("M179,611 Q185,616 190,611", shade(c, -0.35), 2.2)) } },
  { id: "shoes-strappy", slot: "shoes", name: "Strappy heels", color: "#d81b4a", view: "148 542 104 82", layers: { shoes: (c) => pair(P("M179,601 Q185,597 192,601 L190,611 Q185,618 181,611Z", c) + line("M179,572 Q185,576 191,572 M179,574 L191,592 M191,574 L180,592", c, 2.6)) } },
  { id: "shoes-maryjane", slot: "shoes", name: "Mary Janes", color: "#d81b4a", view: "148 542 104 82", layers: { shoes: (c) => pair(P("M178,556 Q185,560 192,556 L192,592 L179,592Z", "#fff", 'opacity=".92"') + line("M178,557 Q185,561 192,557", "#f9c6d6", 2.5) + P(SHOE, c) + P("M181,590 Q185,599 190,590Z", "#fff") + line("M179,594 L191,594", shade(c, -0.2), 2.4) + C(189, 594, 1.6, "#ffd23f")) } },
];

// ---------- headwear and jewelry ----------
/** A band over the top of the hair, from ear to ear. */
const band = (c: string, w: number) => line("M157,86 Q160,45 200,44 Q240,45 243,86", c, w) + line("M160,74 Q168,49 200,47 Q226,48 236,64", shade(c, 0.5), w * 0.28, 'opacity=".7"');
const CROWNS: Item[] = [
  { id: "crown-band", slot: "crown", name: "Headband", color: "#d81b4a", layers: { crown: (c) => band(c, 6) } },
  { id: "crown-bowband", slot: "crown", name: "Bow headband", color: "#d81b4a", layers: { crown: (c) => band(c, 5) + bow(167, 58, 1, c) } },
  { id: "crown-wideband", slot: "crown", name: "Flower headband", color: "#ff6fae", layers: { crown: (c) => band(shade(c, 0.25), 13) + flower(166, 62, 8, shade(c, -0.25)) + C(166, 62, 3.4, "#fff") } },
  { id: "crown-roseband", slot: "crown", name: "Rose garland", color: "#ff6fae", layers: { crown: (c) => band(shade(c, 0.4), 6) + [[159, 78], [163, 64], [173, 53], [186, 47], [200, 45], [214, 47], [227, 53], [237, 64], [241, 78]].map(([x, y], i) => E(x + 4, y + 3, 4, 2, "#6cbf6a") + flower(x, y, i === 1 ? 6.5 : 3.8, i === 1 ? "#e8364f" : i % 2 ? c : shade(c, 0.5))).join("") } },
  { id: "crown-clip", slot: "crown", name: "Flower clip", color: "#ff6fae", layers: { crown: (c) => E(158, 86, 7, 3.5, "#6cbf6a") + E(176, 60, 7, 3.5, "#6cbf6a") + flower(165, 70, 8.5, shade(c, 0.25)) + flower(177, 58, 4.5, shade(c, 0.5)) + flower(156, 84, 4.5, c) } },
  {
    id: "crown-snowhat", slot: "crown", name: "Snowflake hat", color: "#d81b4a", view: "138 -4 124 100",
    layers: {
      crown: (c) => {
        const flake = (x: number, y: number, r: number) => [0, 60, 120].map((a) => { const t = (a * Math.PI) / 180; const dx = +(Math.cos(t) * r).toFixed(1); const dy = +(Math.sin(t) * r).toFixed(1); return line(`M${x - dx},${y - dy} L${x + dx},${y + dy}`, "#fff", 1.6); }).join("") + C(x, y, 1.8, "#fff");
        return `<g transform="translate(0 -6)">` + lg("ht", [[0, shade(c, 0.22)], [1, shade(c, -0.12)]]) + P("M154,78 Q150,20 200,18 Q250,20 246,78Z", "url(#ht)") + line("M172,26 Q162,44 162,68 M200,20 L200,66 M228,26 Q238,44 238,68", shade(c, -0.25), 1.4, 'opacity=".5"') +
          C(200, 16, 10, shade(c, 0.35)) + flake(176, 46, 7) + flake(200, 42, 9) + flake(224, 46, 7) +
          P("M151,80 Q152,62 200,58 Q248,62 249,80 Q250,88 246,90 Q200,68 154,90 Q150,88 151,80Z", shade(c, 0.6), `stroke="${shade(c, 0.2)}" stroke-width="1"`) + [160, 172, 186, 200, 214, 228, 240].map((x) => C(x, 66 + ((x - 200) / 46) ** 2 * 13, 2, c)).join("") + "</g>";
      },
    },
  },
  {
    id: "crown-furhat", slot: "crown", name: "Fluffy winter hat", color: "#ffffff",
    layers: {
      crown: (c) =>
        lg("ht", [[0, c], [1, shade(c, -0.1)]]) + P("M160,62 Q158,18 202,18 Q244,20 241,62Z", "url(#ht)", `stroke="${shade(c, -0.12)}" stroke-width="1"`) +
        [[154, 74], [164, 66], [176, 60], [188, 57], [200, 56], [212, 57], [224, 60], [236, 66], [246, 74]].map(([x, y]) => C(x, y, 9.5, c, `stroke="${shade(c, -0.1)}" stroke-width="1"`)).join("") + [[164, 67], [182, 60], [200, 58], [218, 60], [236, 67]].map(([x, y]) => C(x, y, 8.5, c)).join("") + bow(230, 42, 1, "#d81b4a"),
    },
  },
];
const JEWELRY: Item[] = [
  { id: "earrings-pearl", slot: "earrings", name: "Pearl earrings", color: "#ffffff", layers: { earrings: (c) => pair(C(161, 124, 3.6, c, `stroke="${shade(c, -0.18)}" stroke-width=".9"`) + C(160, 122.8, 1.1, "#fff")) } },
  { id: "earrings-heart", slot: "earrings", name: "Heart earrings", color: "#ff5252", layers: { earrings: (c) => pair(line("M161,118 L161,124", "#ffd23f", 1.4) + P("M161,133 C152,126 156,119 161,124 C166,119 170,126 161,133Z", c, `stroke="${shade(c, -0.25)}" stroke-width=".6"`)) } },
  { id: "necklace-beads", slot: "necklace", name: "Berry beads", color: "#d81b4a", layers: { necklace: (c) => Array.from({ length: 9 }, (_, i) => { const t = i / 8; const x = 188 + 24 * t; const y = 176 + 40 * t * (1 - t); return C(x, y, 2.4, c) + C(x - 0.7, y - 0.7, 0.8, "#fff", 'opacity=".8"'); }).join("") } },
];

export const CHARACTER_ITEMS: Item[] = [...HAIR, ...DRESSES, ...SEPARATES, ...SHOES, ...CROWNS, ...JEWELRY];
