// The design tokens in globals.css must meet WCAG contrast in both themes
// (docs/design-system.md section 1). OKLCH is converted to sRGB here.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "app");
const css = readFileSync(join(appDir, "globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const layout = readFileSync(join(appDir, "layout.tsx"), "utf8");

/** The body of the block that opens at the first `{` after `from`. */
function blockAt(source, from) {
  const open = source.indexOf("{", from);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) return source.slice(open + 1, i);
  }
  throw new Error("unbalanced braces");
}

const declarations = (body) => Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;{}]+);/g)].map((m) => [m[1], m[2].trim()]));
const light = declarations(blockAt(css, css.indexOf(":root")));
const darkBlock = blockAt(css, css.indexOf("(prefers-color-scheme: dark)"));
const themes = { light, dark: { ...light, ...declarations(darkBlock) } };

/** OKLCH (L 0..1) to linear sRGB, clipped to the gamut. */
function linearRgb(L, C, H) {
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
}

function token(theme, name) {
  const value = themes[theme][name];
  assert.ok(value, `--${name} is defined (${theme})`);
  const alias = value.match(/^var\(--([\w-]+)\)$/);
  if (alias) return token(theme, alias[1]);
  const m = value.match(/^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/);
  assert.ok(m, `--${name} is an opaque oklch() colour, got ${value}`);
  return linearRgb(m[1] / 100, +m[2], +m[3]);
}

const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
function contrast(x, y) {
  const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

const hex = (rgb) =>
  "#" + rgb.map((v) => Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255).toString(16).padStart(2, "0")).join("");

const surfaces = ["bg", "surface", "surface-2", "surface-3"];
const textPairs = [
  ...surfaces.flatMap((s) => [["ink", s], ["muted", s]]),
  // Brand-soft and the status tints also sit under body and helper text.
  ...["brand-soft", "ok-soft", "warn-soft", "danger-soft"].flatMap((s) => [["ink", s], ["muted", s]]),
  ["subtle", "bg"],
  ["subtle", "surface"],
  ["brand", "bg"],
  ["brand", "surface"],
  ["brand", "surface-2"],
  ["brand", "brand-soft"],
  ["brand-ink", "brand"],
  ["brand-ink", "brand-hover"],
  ["danger-ink", "danger"],
  ["ok", "ok-soft"],
  ["warn", "warn-soft"],
  ["danger", "danger-soft"],
  ["danger", "bg"],
  ["danger", "surface"],
  ["ink", "add-bg"],
  ["ink", "remove-bg"],
];
const uiPairs = [
  ["line-strong", "surface"],
  ["line-strong", "bg"],
  ["focus", "bg"],
  ["focus", "surface"],
  ["focus", "surface-3"],
];

test("the OKLCH conversion matches known sRGB anchors", () => {
  assert.equal(hex(linearRgb(1, 0, 0)), "#ffffff");
  assert.equal(hex(linearRgb(0, 0, 0)), "#000000");
  assert.equal(hex(linearRgb(0.627955, 0.257683, 29.2339)), "#ff0000");
  assert.equal(hex(linearRgb(0.452014, 0.313214, 264.052)), "#0000ff");
  assert.ok(Math.abs(contrast(linearRgb(1, 0, 0), linearRgb(0, 0, 0)) - 21) < 0.01);
});

for (const theme of Object.keys(themes)) {
  for (const [minimum, pairs, kind] of [[4.5, textPairs, "text"], [3, uiPairs, "border and focus"]]) {
    test(`${theme} ${kind} pairs reach ${minimum}:1`, () => {
      const failures = pairs
        .map(([fg, bg]) => [fg, bg, contrast(token(theme, fg), token(theme, bg))])
        .filter(([, , ratio]) => ratio < minimum)
        .map(([fg, bg, ratio]) => `${fg} on ${bg}: ${ratio.toFixed(2)}`);
      assert.deepEqual(failures, []);
    });
  }
}

test("dark tokens are declared once and no theme classes remain", () => {
  assert.equal(css.match(/prefers-color-scheme:\s*dark/g).length, 1);
  assert.doesNotMatch(css, /:root\.(dark|light)|:not\(\.light\)/);
});

test("globals.css has no raw hex colours outside comments", () => {
  assert.deepEqual(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], []);
});

test("the viewport theme colours are the --bg tokens", () => {
  for (const theme of Object.keys(themes)) {
    const colour = layout.match(new RegExp(`prefers-color-scheme: ${theme}\\)", color: "(#[0-9a-f]{6})"`))?.[1];
    assert.equal(colour, hex(token(theme, "bg")), theme);
  }
});

test("every local font file named in layout.tsx exists", () => {
  const sources = [...layout.matchAll(/src: "([^"]+\.woff2)"/g)].map((m) => m[1]);
  assert.equal(sources.length, 2);
  for (const source of sources) assert.ok(existsSync(resolve(appDir, source)), source);
});
