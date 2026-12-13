// Draws the hero's ring text as vector outlines: src/components/sections/home/hero-ring.ts (D-042).
//
// Safari (every browser on an iPhone) cannot shape Arabic along an SVG <textPath>: letters lose
// their joins, overlap and leave a gap. Outlines look the same in every browser.
//
// Run it after changing a phrase below: npm run build, then node scripts/hero-ring.mjs
// The build is needed for its font files: next/font downloads them to .next/static/media.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import prettier from "prettier";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "src/components/sections/home/hero-ring.ts");
// The shaping library next/font itself uses, so the repository needs no font package of its own.
const createFont = createRequire(import.meta.url)(
  "next/dist/compiled/@next/font/dist/fontkit"
).default;

const RADIUS = 91; // the baseline, in a 200 x 200 square like the dashed ring's
const UNITS = 20; // written as whole numbers in a square 20 times that size, which is shorter
const GAP = 13.2; // between two phrases, with the star in its middle
const RINGS = {
  ar: {
    phrases: ["مهندس حاسوب", "مطوّر ويب متكامل", "غزة، فلسطين"],
    sample: "م",
    size: 8,
    repeat: 3
  },
  en: {
    phrases: ["Computer engineer", "Full-Stack developer", "Gaza, Palestine"],
    sample: "a",
    size: 7.6,
    repeat: 2
  }
};

/** The built Plex Sans Arabic 600 file that has a glyph for `sample`. */
function loadFont(sample) {
  const dir = path.join(root, ".next/static");
  for (const file of readdirSync(path.join(dir, "css"))) {
    const css = readFileSync(path.join(dir, "css", file), "utf8");
    for (const [, face] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      const media = face.match(/media\/([^)"']+)/)?.[1];
      if (!media || !/IBM Plex Sans Arabic/.test(face) || !/font-weight:\s*600/.test(face))
        continue;
      const font = createFont(readFileSync(path.join(dir, "media", media)));
      if (font.hasGlyphForCodePoint(sample.codePointAt(0))) return font;
    }
  }
  throw new Error("Plex Sans Arabic 600 is not in .next: run `npm run build` first.");
}

const JOINS_NEXT = /[\u0626\u0628\u062a-\u062e\u0633-\u063a\u0641-\u0647\u064a]/; // two-sided letters

/**
 * Shapes one phrase. Always with a newly loaded font: this fontkit keeps state between calls, and
 * the third phrase on a shared font came out with unjoined letters ("م ه ندس", D-044).
 */
function shape(phrase, sample) {
  const run = loadFont(sample).layout(phrase);
  // Check the joins: a letter that touches a neighbour must not be drawn in its standalone shape.
  const letters = [...phrase.replace(/\p{M}/gu, "")];
  const joined = letters.map(
    (letter, i) =>
      (/\p{L}/u.test(letter) && JOINS_NEXT.test(letters[i - 1] ?? "")) ||
      (JOINS_NEXT.test(letter) && /\p{L}/u.test(letters[i + 1] ?? ""))
  );
  const alone = new Set(letters.filter((_, i) => !joined[i]));
  for (const letter of new Set(letters.filter((l, i) => joined[i] && !alone.has(l)))) {
    const standalone = loadFont(sample).layout(letter).glyphs[0].id;
    if (run.glyphs.some((glyph) => glyph.id === standalone))
      throw new Error(`"${letter}" in "${phrase}" is not joined to its neighbour.`);
  }
  return run;
}

/** Bends a point of the straight line of text onto the circle; x = 0 is the top. */
function bend(x, y) {
  const angle = x / RADIUS;
  return [100 + (RADIUS + y) * Math.sin(angle), 100 - (RADIUS + y) * Math.cos(angle)];
}

const round = (n) => Math.round(n * UNITS);

/** Collects path commands, given straight-line coordinates, as one compact path on the circle. */
function pen() {
  let d = "";
  let last = [0, 0]; // the rounded current point on the circle, so rounding errors never add up
  let straight = [0, 0]; // the same point on the straight line
  const write = (letter, numbers) => {
    d += letter + numbers.join(" ").replace(/ -/g, "-");
  };
  const emit = (letter, points) => {
    const relative = points.map(([x, y]) => [round(x) - last[0], round(y) - last[1]]);
    write(letter, relative.flat());
    const [x, y] = relative.at(-1);
    last = [last[0] + x, last[1] + y];
  };
  return {
    /** Starts a contour. Absolute, because "z" returns to a point this does not track. */
    move(args) {
      last = bend(...args).map(round);
      straight = args;
      write("M", last);
    },
    line(args) {
      const to = bend(...args);
      if (Math.abs(args[0] - straight[0]) > 1) {
        // A long stroke becomes an arc, so the joins between letters follow the circle.
        const from = bend(...straight);
        const mid = bend((straight[0] + args[0]) / 2, (straight[1] + args[1]) / 2);
        emit("q", [[0, 1].map((i) => 2 * mid[i] - (from[i] + to[i]) / 2), to]);
      } else emit("l", [to]);
      straight = args;
    },
    curve(args) {
      const points = [];
      for (let i = 0; i < args.length; i += 2) points.push(bend(args[i], args[i + 1]));
      emit(points.length === 2 ? "q" : "c", points);
      straight = args.slice(-2);
    },
    close() {
      d += "z";
    },
    get d() {
      return d;
    }
  };
}

function draw({ phrases, sample, size, repeat }) {
  const font = loadFont(sample);
  const scale = size / font.unitsPerEm;
  const rtl = sample === "م";
  // Read right to left, the first phrase is the rightmost (the last one clockwise).
  const runs = (rtl ? [...phrases].reverse() : phrases).map((text) => shape(text, sample));
  const sector = (2 * Math.PI * RADIUS) / repeat;
  const natural = runs.reduce((sum, run) => sum + run.advanceWidth * scale, 0);
  const free = sector - natural - GAP * runs.length;
  // Latin letters share the free space. Arabic must not be spaced out (it breaks the joins, R3):
  // there it goes to the gaps.
  const letters = runs.reduce((sum, run) => sum + run.glyphs.length, 0);
  const spacing = rtl ? 0 : free / letters;
  const gap = rtl ? GAP + free / runs.length : GAP;
  if (gap < 8 || spacing < 0) throw new Error("The phrases do not fit: lower the size.");

  const path = pen();
  let x = -sector / 2;
  for (const run of runs) {
    // A four-pointed star in the gap before each phrase, like the marquee's ✦.
    const [cx, cy, r, w] = [x + gap / 2, size * 0.32, size * 0.3, size * 0.07];
    path.move([cx, cy + r]);
    path.curve([cx + w, cy + w, cx + r, cy]);
    path.curve([cx + w, cy - w, cx, cy - r]);
    path.curve([cx - w, cy - w, cx - r, cy]);
    path.curve([cx - w, cy + w, cx, cy + r]);
    path.close();
    x += gap;
    run.glyphs.forEach((glyph, i) => {
      const at = run.positions[i];
      const place = (args) =>
        args.map((n, j) => (j % 2 === 0 ? x + (n + at.xOffset) * scale : (n + at.yOffset) * scale));
      for (const { command, args } of glyph.path.commands) {
        if (command === "moveTo") path.move(place(args));
        else if (command === "lineTo") path.line(place(args));
        else if (command === "closePath") path.close();
        else path.curve(place(args));
      }
      x += at.xAdvance * scale + spacing;
    });
  }
  return { phrases, repeat, d: path.d };
}

const rings = Object.fromEntries(Object.entries(RINGS).map(([key, ring]) => [key, draw(ring)]));
const source = `// Generated by scripts/hero-ring.mjs (D-042): do not edit by hand.

/** The ring's words as outlines: \`d\` is one sector, drawn \`repeat\` times around the circle. */
export const HERO_RING = ${JSON.stringify(rings)};
`;
writeFileSync(
  OUT,
  await prettier.format(source, { ...(await prettier.resolveConfig(OUT)), parser: "typescript" })
);
for (const [key, ring] of Object.entries(rings)) console.log(key, `${ring.d.length} characters`);
