import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = join(here, "..");
const srcRoot = join(webRoot, "src");

const { default: manifest } = await import("../src/app/manifest.ts");
const m = manifest();

function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

/** OKLCH (L in %) to an sRGB hex string, clipped to the gamut. */
function oklchToHex(L, C, H) {
  L /= 100;
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return (
    "#" +
    lin
      .map((v) => Math.min(1, Math.max(0, v)))
      .map((v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
      .map((v) => Math.round(v * 255).toString(16).padStart(2, "0"))
      .join("")
  );
}

/** First value of a design token in globals.css, as hex. The first :root block is the light theme. */
function token(name) {
  const css = readFileSync(join(srcRoot, "app/globals.css"), "utf8");
  const match = css.match(new RegExp(`--${name}:\\s*oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\)`));
  assert.ok(match, `--${name} is an oklch() colour in globals.css`);
  return oklchToHex(Number(match[1]), Number(match[2]), Number(match[3]));
}

test("manifest identifies the app and opens it in standalone mode", () => {
  assert.equal(m.name, "Rolewright");
  assert.equal(m.short_name, "Rolewright");
  assert.equal(m.start_url, "/app");
  assert.equal(m.scope, "/");
  assert.equal(m.display, "standalone");
});

test("manifest colours come from the light theme tokens in globals.css", () => {
  assert.equal(m.background_color.toLowerCase(), token("bg"));
  assert.equal(m.theme_color.toLowerCase(), token("brand"));
});

test("manifest lists 192 and 512 PNG icons, with a maskable 512", () => {
  const icons = m.icons;
  assert.deepEqual(
    icons.map((i) => [i.src, i.sizes, i.type, i.purpose]),
    [
      ["/icons/192", "192x192", "image/png", "any"],
      ["/icons/512", "512x512", "image/png", "any"],
      ["/icons/512", "512x512", "image/png", "maskable"],
    ],
  );
});

test("no source file mentions a service worker", () => {
  for (const file of filesUnder(srcRoot)) {
    const text = readFileSync(file, "utf8");
    assert.ok(!text.includes("serviceWorker"), `${file} mentions a service worker`);
  }
});
