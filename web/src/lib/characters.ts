// The Dress Up dolls. Each character has her own face, proportions and signature outfit.
// Hair, hats and clothes are drawn once on a template doll; headFit and bodyFit then move and scale
// every layer the same way as the character's own head or body, so each item fits everyone.
import type { Look, Slot } from "./wardrobe";
import { P, line, C, E, shade, mirror, FACE, TORSO, LEG, FOOT } from "./drawKit";

export interface Character {
  id: string;
  name: string;
  /** Head size, body width and body height, relative to the template doll. */
  head: number;
  width: number;
  height: number;
  face: "classic" | "fashion" | "storybook";
  /** Storybook faces only. */
  jaw?: "heart" | "round" | "oval";
  eyeSize?: number;
  /** Eye slant in degrees: positive lifts the outer corners. */
  eyeTilt?: number;
  mouth?: "smile" | "open" | "soft";
  skin: string;
  eyes: string;
  lips: string;
  /** Signature outfit: slot -> [item id, color]. */
  wears: Partial<Record<Slot, [string, string]>>;
}

const story = { face: "storybook" as const, head: 1.36, width: 0.95, height: 0.86 };
const RED = "#d81b4a";
const PINK = "#ff6fae";
export const CHARACTERS: Character[] = [
  {
    id: "ruby", name: "Ruby", face: "fashion", head: 1.1, width: 0.94, height: 0.97,
    skin: "#ffe0c7", eyes: "#68727f", lips: "#d94f7a",
    wears: { hair: ["hair-straight", "#c8461e"], dress: ["dress-hearts", "#a4e4da"], shoes: ["shoes-flats", PINK] },
  },
  {
    ...story, id: "minty", name: "Minty", jaw: "heart", eyeSize: 1.06, eyeTilt: 3, mouth: "open",
    skin: "#ffe0c7", eyes: "#1f8f7a", lips: "#d94f7a",
    wears: { hair: ["hair-waves", "#8fcabd"], crown: ["crown-wideband", PINK], dress: ["dress-polka", PINK], shoes: ["shoes-booties", RED] },
  },
  {
    ...story, id: "stella", name: "Stella", head: 1.3, height: 0.9, jaw: "heart", eyeSize: 0.98, eyeTilt: 9, mouth: "smile",
    skin: "#f6c9a4", eyes: "#3d9a5b", lips: "#c96b6b",
    wears: { hair: ["hair-waves", "#cbb59c"], crown: ["crown-band", RED], earrings: ["earrings-pearl", "#ffffff"], dress: ["dress-lace", RED], shoes: ["shoes-strappy", RED] },
  },
  {
    ...story, id: "holly", name: "Holly", head: 1.5, width: 0.92, height: 0.8, jaw: "round", eyeSize: 1.1, eyeTilt: 2, mouth: "soft",
    skin: "#f6c9a4", eyes: "#3b7dd8", lips: "#d94f7a",
    wears: { hair: ["hair-soft", "#cbb59c"], crown: ["crown-snowhat", RED], top: ["top-pompom", RED], bottom: ["bottom-ruffles", PINK], shoes: ["shoes-booties", PINK] },
  },
  {
    ...story, id: "daisy", name: "Daisy", head: 1.38, jaw: "round", eyeSize: 1, eyeTilt: 0, mouth: "soft",
    skin: "#ffe0c7", eyes: "#3b7dd8", lips: "#f08aa8",
    wears: { hair: ["hair-ringlets", "#e9b96a"], crown: ["crown-bowband", RED], dress: ["dress-brocade", RED], shoes: ["shoes-maryjane", RED] },
  },
  {
    ...story, id: "coral", name: "Coral", head: 1.26, width: 0.94, height: 0.93, jaw: "oval", eyeSize: 0.96, eyeTilt: 5, mouth: "smile",
    skin: "#ffe0c7", eyes: "#1f8f7a", lips: "#d94f7a",
    wears: { hair: ["hair-waves", "#eea678"], crown: ["crown-roseband", PINK], necklace: ["necklace-beads", RED], dress: ["dress-petal", PINK], shoes: ["shoes-flats", RED] },
  },
  {
    ...story, id: "rosie", name: "Rosie", head: 1.34, jaw: "oval", eyeSize: 1.02, eyeTilt: 4, mouth: "smile",
    skin: "#ffe0c7", eyes: "#3b7dd8", lips: "#d94f7a",
    wears: { hair: ["hair-ringlets", "#f2d16b"], crown: ["crown-band", RED], dress: ["dress-buttons", RED], shoes: ["shoes-maryjane", RED] },
  },
  {
    ...story, id: "clara", name: "Clara", head: 1.3, height: 0.9, jaw: "heart", eyeSize: 0.96, eyeTilt: 6, mouth: "soft",
    skin: "#ffe0c7", eyes: "#1f8f7a", lips: "#e8364f",
    wears: { hair: ["hair-ringlets", "#cbb59c"], crown: ["crown-bowband", RED], necklace: ["necklace-beads", RED], dress: ["dress-sweetheart", RED], shoes: ["shoes-strappy", RED] },
  },
  {
    ...story, id: "lily", name: "Lily", head: 1.38, jaw: "round", eyeSize: 1.04, eyeTilt: 3, mouth: "open",
    skin: "#ffe0c7", eyes: "#68727f", lips: "#d94f7a",
    wears: { hair: ["hair-waves", "#f3dfa2"], crown: ["crown-clip", PINK], earrings: ["earrings-pearl", "#ffffff"], dress: ["dress-snow", "#ffffff"], shoes: ["shoes-flats", PINK] },
  },
  {
    ...story, id: "goldie", name: "Goldie", head: 1.42, height: 0.83, jaw: "round", eyeSize: 1.02, eyeTilt: -2, mouth: "smile",
    skin: "#ffe0c7", eyes: "#3b7dd8", lips: "#e8364f",
    wears: { hair: ["hair-fluffy", "#f2a95c"], dress: ["dress-collar", PINK], shoes: ["shoes-maryjane", RED] },
  },
  {
    ...story, id: "noelle", name: "Noelle", head: 1.28, height: 0.91, jaw: "oval", eyeSize: 0.96, eyeTilt: 4, mouth: "smile",
    skin: "#ffe0c7", eyes: "#3b7dd8", lips: "#d94f7a",
    wears: { hair: ["hair-soft", "#f3dfa2"], crown: ["crown-furhat", "#ffffff"], top: ["top-sailor", "#ffffff"], bottom: ["bottom-flounce", PINK], shoes: ["shoes-booties", RED] },
  },
  // The original doll. Her outfit is defaultLook(); looks saved before there were characters belong to her.
  { id: "classic", name: "Bella", face: "classic", head: 1, width: 1, height: 1, skin: "#f6c9a4", eyes: "#3b7dd8", lips: "#d94f7a", wears: {} },
];
const BY_ID = new Map(CHARACTERS.map((c) => [c.id, c]));
/** Unknown ids give the classic doll. */
export const characterById = (id: unknown): Character => BY_ID.get(id as string) ?? BY_ID.get("classic")!;

// ---------- fitting ----------
const FLOOR = 618; // the feet stay here
const CHIN = 150; // the head grows from here
type Fit = { s: [number, number]; t: [number, number] };
const bodyOf = (c: Character): Fit => ({ s: [c.width, c.height], t: [200 * (1 - c.width), FLOOR * (1 - c.height)] });
const headOf = (c: Character): Fit => ({ s: [c.head, c.head], t: [200 * (1 - c.head), CHIN * c.height + FLOOR * (1 - c.height) - CHIN * c.head + (c.face === "storybook" ? 8 : 0)] });
const attr = ({ s, t }: Fit) => (s[0] === 1 && s[1] === 1 ? "" : ` transform="matrix(${[s[0], 0, 0, s[1], t[0], t[1]].map((n) => +n.toFixed(3)).join(" ")})"`);
export const bodyFit = (c: Character) => attr(bodyOf(c));
export const headFit = (c: Character) => attr(headOf(c));
/** Move a crop box from the template doll to the same spot on this character. */
export function fitView(c: Character, view: string, onHead: boolean): string {
  const [x, y, w, h] = view.split(" ").map(Number);
  const { s, t } = onHead ? headOf(c) : bodyOf(c);
  return [x * s[0] + t[0], y * s[1] + t[1], w * s[0], h * s[1]].map((n) => +n.toFixed(1)).join(" ");
}

// ---------- body ----------
export function drawBody(look: Look) {
  const s = look.skin;
  const dark = shade(s, -0.18);
  const slip = 'stroke="#e2dcef" stroke-width="1.5"';
  return [
    P(LEG, s), mirror(P(LEG, s)), line("M199,340 L198,440", dark, 1, 'opacity=".35"'),
    line("M180,448 Q184,453 189,448 M211,448 Q216,453 220,448", dark, 1.2, 'opacity=".45"'),
    P(FOOT, s), mirror(P(FOOT, s)),
    `<rect x="191" y="132" width="18" height="52" rx="6" fill="${s}"/>`,
    P("M191,150 L209,150 L209,160 Q200,170 191,160Z", dark, 'opacity=".4"'),
    P(TORSO, s),
    line("M182,186 Q191,191 198,188", dark, 1.2, 'opacity=".5"'), line("M218,186 Q209,191 202,188", dark, 1.2, 'opacity=".5"'),
    // a plain slip, so the doll is never undressed; under a dress it stays below the neckline
    look.items.dress
      ? P("M170,218 L230,218 Q223,240 217,266 Q228,288 226,306 Q214,316 200,316 Q186,316 174,306 Q172,288 183,266 Q177,240 170,218Z", "#f4f1fb")
      : P("M164,200 Q200,194 236,200 L236,214 Q226,240 220,266 Q232,288 230,306 Q214,318 200,318 Q186,318 170,306 Q168,288 180,266 Q174,240 164,214Z", "#f4f1fb", slip) + line("M171,201 L175,180 M229,201 L225,180", "#f4f1fb", 3),
  ].join("");
}
export function drawArms(look: Look) {
  const s = look.skin;
  const arm = line("M162,190 Q150,222 148,256", s, 13) + line("M148,256 Q146,290 151,318", s, 10) + P("M146,316 Q144,330 150,337 Q157,334 156,318Z", s);
  return arm + mirror(arm);
}

// ---------- faces ----------
// All faces share the hairline and cheek width of FACE, so every hairstyle and hat sits right.
export function drawHead(look: Look): string {
  const ch = characterById(look.character);
  const brow = shade(look.items.hair ? look.items.hair.color : "#5a4030", -0.4);
  if (ch.face === "storybook") return storybookHead(look, ch, brow);
  return ch.face === "fashion" ? fashionHead(look, brow) : classicHead(look, brow);
}
const ears = (s: string) => E(161, 108, 5, 9, s) + E(239, 108, 5, 9, s);
const LASH = "#2a1d2b";

function classicHead(look: Look, brow: string) {
  const s = look.skin;
  const dark = shade(s, -0.18);
  const eye =
    P("M171,104 Q184,89 197,101 Q184,96 171,104Z", "#b98ad6", 'opacity=".5"') +
    P("M172,106 Q184,96 196,106 Q184,113 172,106Z", "#fff") +
    C(184, 105.5, 5.6, look.eyes) + C(184, 105.5, 2.6, "#1d1720") + C(186, 103.6, 1.6, "#fff") +
    line("M197,105 Q184,95 171,105 L166,101", LASH, 2.4) +
    line("M172,102 L168,98 M175,99.5 L172,95 M179,97.5 L177,93", LASH, 1.4) +
    line("M174,109 Q184,113 194,109", LASH, 0.8, 'opacity=".5"') +
    line("M171,91 Q182,83 195,88", brow, 2.4);
  return [
    ears(s), P(FACE, s), eye, mirror(eye),
    line("M200,112 Q197,123 199,126 Q202,127 204,125", dark, 1.5, 'opacity=".7"'),
    E(174, 123, 9, 5, "#ff7a9a", 'opacity=".28"'), E(226, 123, 9, 5, "#ff7a9a", 'opacity=".28"'),
    P("M189,134 Q195,129 200,132 Q205,129 211,134 Q200,137 189,134Z", look.lips),
    P("M189,134 Q200,145 211,134 Q200,138 189,134Z", shade(look.lips, -0.1)),
    E(203, 139, 3, 1.2, "#fff", 'opacity=".5"'),
  ].join("");
}

/** Slim oval face, almond eyes with long lashes, sculpted cheeks. */
function fashionHead(look: Look, brow: string) {
  const s = look.skin;
  const dark = shade(s, -0.2);
  const face = "M162,98 Q161,58 200,58 Q239,58 238,98 Q238,122 223,139 Q210,154 200,154 Q190,154 177,139 Q162,122 162,98Z";
  const eye =
    P("M168,104 Q181,87 197,101 Q183,95 168,104Z", "#a8788a", 'opacity=".45"') +
    P("M170,107 Q182,94 196,107 Q184,116 170,107Z", "#fff") +
    C(183.5, 105.5, 6.6, shade(look.eyes, -0.35)) + C(183.5, 105.5, 5.6, look.eyes) + E(183.5, 108, 3.6, 2.2, shade(look.eyes, 0.45), 'opacity=".7"') +
    C(183.5, 105.2, 3, "#17121a") + C(186, 102.8, 1.8, "#fff") + C(181, 108.2, 0.8, "#fff") +
    P("M197,107 Q184,92 170,105 L163,100 Q168,102 171,101 Q184,90 197,107Z", LASH) +
    line("M169,103 L163,97 M172,100 L167,93 M176,97.5 L173,91 M181,96 L180,90 M186,96 L187,91", LASH, 1.3) +
    line("M172,109 Q184,117 194,109", LASH, 0.9, 'opacity=".55"') + line("M173,111 L170,113 M177,113 L175,115.5", LASH, 0.8, 'opacity=".7"') +
    P("M168,89 Q180,79 196,86 Q181,83 168,89Z", brow, `stroke="${brow}" stroke-width="1.4" stroke-linejoin="round"`);
  return [
    ears(s), P(face, s),
    P("M162,98 Q162,122 177,139 Q170,122 166,108Z M238,98 Q238,122 223,139 Q230,122 234,108Z", dark, 'opacity=".3"'),
    eye, mirror(eye),
    line("M196.5,122 Q198,125 200,125 Q202,125 203.5,122", dark, 1.4), line("M203,104 Q204,114 203,119", dark, 0.9, 'opacity=".4"'),
    E(174, 124, 8, 5, "#ff7a9a", 'opacity=".25"'), E(226, 124, 8, 5, "#ff7a9a", 'opacity=".25"'),
    P("M188,136 Q195,130 200,133 Q205,130 212,136 Q200,139 188,136Z", shade(look.lips, -0.08)),
    P("M188,136 Q200,139 212,136 Q206,145 200,145 Q194,145 188,136Z", shade(look.lips, 0.12)),
    line("M189,136 Q200,139 211,136", shade(look.lips, -0.35), 0.9), E(201, 141, 4, 1.2, "#fff", 'opacity=".5"'),
    line("M196,149 Q200,150.5 204,149", dark, 1, 'opacity=".5"'),
  ].join("");
}

const JAW = {
  heart: "M161,98 Q161,58 200,58 Q239,58 239,98 Q239,120 224,135 Q209,150 200,151 Q191,150 176,135 Q161,120 161,98Z",
  round: "M161,100 Q160,58 200,58 Q240,58 239,100 Q240,128 222,141 Q210,150 200,150 Q190,150 178,141 Q160,128 161,100Z",
  oval: "M161,98 Q161,58 200,58 Q239,58 239,98 Q239,124 222,139 Q209,153 200,153 Q191,153 178,139 Q161,124 161,98Z",
};
/** Big shiny eyes, a tiny nose and rosy cheeks. */
function storybookHead(look: Look, ch: Character, brow: string) {
  const s = look.skin;
  const dark = shade(s, -0.24);
  const iris = look.eyes;
  const eye =
    P("M165,108 Q170,90 184,90 Q196,91 197,106 Q190,95 181,96 Q171,97 165,108Z", "#d98aa0", 'opacity=".45"') +
    P("M168,110 Q170,97 183,96.5 Q195,98 195,111 Q190,121.5 181,121.5 Q171,120 168,110Z", "#fff") +
    E(182, 108.8, 10.6, 12, shade(iris, -0.5)) + E(182, 109.4, 9.4, 10.8, iris) + E(182, 114.4, 7, 5.2, shade(iris, 0.5), 'opacity=".75"') +
    E(182, 108.4, 5.2, 6.4, "#140f18") + E(178.2, 103.6, 3.3, 3.8, "#fff") + C(186, 114.6, 1.5, "#fff", 'opacity=".9"') +
    P("M196,110 Q194,97 183,96.5 Q172,97 168,110 L161,105.5 Q165,106 167,103.5 Q172,94 184,94 Q195,95 196,110Z", LASH) +
    line("M166.5,104 L161,99.5 M169.5,99.5 L165.5,94 M174,96 L171.5,90.5", LASH, 1.6) +
    line("M171,117.5 Q181,124.5 191,118", "#6b4650", 1, 'opacity=".7"');
  const k = 0.9 * (ch.eyeSize ?? 1);
  // Placed in the left half and mirrored, so a tilt lifts both outer corners.
  const placed = `<g transform="translate(181 109) rotate(${ch.eyeTilt ?? 0}) scale(${k}) translate(-181 -109)">${eye}</g>` + line("M169,85.5 Q180,78.5 193,83.5", brow, 1.9, 'opacity=".85"');
  const mouth = {
    smile: P("M189,133.5 Q196,134 200,135.6 Q204,134 211,133.5 Q200,142 189,133.5Z", look.lips) + P("M190,134.5 Q200,141 210,134.5 Q200,147.5 190,134.5Z", shade(look.lips, 0.15)) + line("M187.5,132.5 Q200,144 212.5,132.5", shade(look.lips, -0.35), 1),
    soft: P("M192,135 Q197,134 200,135.6 Q203,134 208,135 Q200,141 192,135Z", look.lips) + P("M193,135.6 Q200,140 207,135.6 Q200,145 193,135.6Z", shade(look.lips, 0.2)) + line("M190.5,134 Q200,142 209.5,134", shade(look.lips, -0.3), 0.9),
    open: P("M189,133 Q200,137 211,133 Q208,145 200,145 Q192,145 189,133Z", shade(look.lips, -0.5)) + P("M191,134.2 Q200,137.4 209,134.2 L207.5,137.6 Q200,140 192.5,137.6Z", "#fff") + E(200, 142.5, 4, 1.8, "#f08a9a") + line("M189,133 Q196,133 200,134.6 Q204,133 211,133 Q208,145 200,145 Q192,145 189,133Z", look.lips, 1.7),
  }[ch.mouth ?? "smile"];
  return [
    `<radialGradient id="ck"><stop offset="0" stop-color="#ff6f8f" stop-opacity=".5"/><stop offset="1" stop-color="#ff6f8f" stop-opacity="0"/></radialGradient>`,
    ears(s), P(JAW[ch.jaw ?? "heart"], s),
    P("M162,92 Q164,62 200,60 Q236,62 238,92 Q228,72 200,71 Q172,72 162,92Z", dark, 'opacity=".28"'),
    E(173, 126, 11, 8, "url(#ck)"), E(227, 126, 11, 8, "url(#ck)"),
    placed, mirror(placed),
    line("M197.5,126.5 Q200,128.5 202.5,126.5", dark, 1.5), E(200, 122.5, 1.6, 2, "#fff", 'opacity=".45"'),
    mouth,
  ].join("");
}
