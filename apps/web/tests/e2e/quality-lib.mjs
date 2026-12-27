// Pure helpers for the quality harness (quality.mjs). No browser, server or
// file system here, so tests/quality-lib.test.mjs can import them.
//
// diffRgba and isTransparentColor are also sent into the browser with
// Function.prototype.toString, so each must stay self-contained: no imports and
// no references to anything outside its own body.

export const CHECKS = ["cls", "reflow", "focus", "visual"];
export const CLS_BUDGET = 0.02;
export const PIXEL_THRESHOLD = 24;
export const CHANGED_BUDGET = 0.001;

/** QUALITY_ONLY=cls,focus → ["cls","focus"]; empty means every check. An unknown name throws. */
export function parseOnly(value) {
  const names = String(value ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const unknown = names.filter((n) => !CHECKS.includes(n));
  if (unknown.length) throw new Error(`QUALITY_ONLY: unknown check ${unknown.join(", ")} (use ${CHECKS.join(", ")})`);
  return names.length ? CHECKS.filter((c) => names.includes(c)) : [...CHECKS];
}

/** Sum of layout-shift values that did not follow user input, and the shifts that count. */
export function sumCls(entries) {
  const counted = entries.filter((e) => !e.hadRecentInput && e.value > 0);
  return { value: counted.reduce((n, e) => n + e.value, 0), counted };
}

export const clsPasses = (value) => value < CLS_BUDGET;

/** True when a computed colour paints nothing (alpha 0 in any of CSS's notations). */
export function isTransparentColor(color) {
  const c = String(color).trim().toLowerCase();
  if (c === "transparent") return true;
  const slash = c.match(/\/\s*([\d.]+)%?\s*\)$/);
  if (slash) return Number(slash[1]) === 0;
  const legacy = c.match(/^(?:rgba|hsla)\(\s*[^,]+,[^,]+,[^,]+,\s*([\d.]+)%?\s*\)$/);
  return legacy ? Number(legacy[1]) === 0 : false;
}

/**
 * Compare two RGBA buffers of the same size. A pixel is changed when any channel
 * differs by more than `threshold`. `out` is a faded copy of `b` with changed
 * pixels painted magenta.
 */
export function diffRgba(a, b, threshold) {
  if (a.length !== b.length) throw new Error("diffRgba needs two buffers of the same length");
  const out = new Uint8ClampedArray(a.length);
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    const differs =
      Math.abs(a[i] - b[i]) > threshold ||
      Math.abs(a[i + 1] - b[i + 1]) > threshold ||
      Math.abs(a[i + 2] - b[i + 2]) > threshold ||
      Math.abs(a[i + 3] - b[i + 3]) > threshold;
    if (differs) {
      changed++;
      out[i] = 255;
      out[i + 1] = 0;
      out[i + 2] = 255;
    } else {
      out[i] = 192 + b[i] / 4;
      out[i + 1] = 192 + b[i + 1] / 4;
      out[i + 2] = 192 + b[i + 2] / 4;
    }
    out[i + 3] = 255;
  }
  return { changed, total: a.length / 4, out };
}

export const diffPasses = (changed, total) => total > 0 && changed / total <= CHANGED_BUDGET;

export const shotName = (screen, width, scheme) => `${screen}--${width}-${scheme}.png`;

/** Counts per check. `results` are { check, status: "PASS" | "FAIL" | "SKIP" }. */
export function summarize(results) {
  const summary = {};
  for (const r of results) {
    const s = (summary[r.check] ??= { pass: 0, fail: 0, skip: 0 });
    s[r.status.toLowerCase()]++;
  }
  return summary;
}

export function formatTable(summary) {
  const rows = [["check", "pass", "fail", "not tested"], ...Object.entries(summary).map(([k, s]) => [k, s.pass, s.fail, s.skip])];
  const widths = rows[0].map((_, i) => Math.max(...rows.map((r) => String(r[i]).length)));
  return rows.map((r) => r.map((c, i) => String(c).padEnd(widths[i])).join("  ").trimEnd()).join("\n");
}
