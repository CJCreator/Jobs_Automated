import test from "node:test";
import assert from "node:assert/strict";
import {
  AVATAR_PALETTE,
  MAX_TOASTS,
  avatarTone,
  initialsFromEmail,
  matchHotkey,
  rovingIndex,
  shouldDismissSwipe,
  stepperProgress,
  toastReducer,
} from "../src/components/ui/ui-logic.mjs";

/* ---------- OKLCH contrast (for the avatar palette) ---------- */

/** @param {string} css e.g. "oklch(92% 0.04 275)" */
function oklchLuminance(css) {
  const m = /^oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)$/.exec(css);
  assert.ok(m, `parseable oklch: ${css}`);
  const L = Number(m[1]) / 100;
  const C = Number(m[2]);
  const h = (Number(m[3]) * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const r = clamp(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s);
  const g = clamp(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s);
  const bl = clamp(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s);
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}
const contrast = (x, y) => {
  const [hi, lo] = [oklchLuminance(x), oklchLuminance(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};

test("avatar palette has six pairs, each at least 4.5:1", () => {
  assert.equal(AVATAR_PALETTE.length, 6);
  for (const { bg, fg } of AVATAR_PALETTE) {
    const ratio = contrast(bg, fg);
    assert.ok(ratio >= 4.5, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`);
  }
});

test("contrast helper sanity: black on white is 21:1", () => {
  assert.equal(Math.round(contrast("oklch(0% 0 0)", "oklch(100% 0 0)")), 21);
});

/* ---------- Initials ---------- */

test("initials come from up to two dot or underscore parts", () => {
  assert.equal(initialsFromEmail("priya.sharma@example.in"), "PS");
  assert.equal(initialsFromEmail("arjun_k_menon@example.in"), "AK");
  assert.equal(initialsFromEmail("ravi@example.in"), "R");
  assert.equal(initialsFromEmail("Ravi.Kumar@Example.IN"), "RK");
});

test("initials ignore +tags, leading separators and empty input", () => {
  assert.equal(initialsFromEmail("neha.rao+jobs@example.in"), "NR");
  assert.equal(initialsFromEmail("._dev@example.in"), "D");
  assert.equal(initialsFromEmail(""), "?");
  assert.equal(initialsFromEmail("@example.in"), "?");
  assert.equal(initialsFromEmail("+tag@example.in"), "?");
  assert.equal(initialsFromEmail(undefined), "?");
});

test("avatar tone is deterministic, case-insensitive and in range", () => {
  const a = avatarTone("priya.sharma@example.in");
  assert.equal(avatarTone("priya.sharma@example.in"), a);
  assert.equal(avatarTone("  PRIYA.Sharma@Example.in "), a);
  for (const e of ["a@b.c", "x", "", "someone.else@example.com", "z_z@q.in"]) {
    const t = avatarTone(e);
    assert.ok(Number.isInteger(t) && t >= 0 && t < AVATAR_PALETTE.length);
  }
  const spread = new Set(Array.from({ length: 60 }, (_, i) => avatarTone(`user${i}@example.in`)));
  assert.ok(spread.size >= 4, "hash spreads across the palette");
});

/* ---------- Hotkeys ---------- */

const BINDINGS = ["g h", "g k", "k", "j"];

test("single keys match directly", () => {
  assert.deepEqual(matchHotkey(BINDINGS, null, "j", 0), { match: "j", pending: null });
  assert.deepEqual(matchHotkey(BINDINGS, null, "J", 0), { match: "j", pending: null });
  assert.deepEqual(matchHotkey(BINDINGS, null, "x", 0), { match: null, pending: null });
});

test("a sequence prefix waits, then completes within the window", () => {
  const first = matchHotkey(BINDINGS, null, "g", 1000);
  assert.deepEqual(first, { match: null, pending: { key: "g", at: 1000 } });
  assert.deepEqual(matchHotkey(BINDINGS, first.pending, "h", 1500), { match: "g h", pending: null });
});

test("a pending g makes k resolve to the sequence, not the single key", () => {
  const { pending } = matchHotkey(BINDINGS, null, "g", 0);
  assert.equal(matchHotkey(BINDINGS, pending, "k", 999).match, "g k");
});

test("the sequence expires after 1s", () => {
  const { pending } = matchHotkey(BINDINGS, null, "g", 0);
  assert.equal(matchHotkey(BINDINGS, pending, "h", 1001).match, null);
  assert.equal(matchHotkey(BINDINGS, pending, "k", 1001).match, "k");
});

test("an unknown second key clears the pending sequence", () => {
  const { pending } = matchHotkey(BINDINGS, null, "g", 0);
  assert.deepEqual(matchHotkey(BINDINGS, pending, "x", 10), { match: null, pending: null });
});

/* ---------- Toast queue ---------- */

const mk = (id) => ({ id, title: id, tone: "info", duration: 5000, leaving: false });
const visible = (s) => s.filter((t) => !t.leaving).map((t) => t.id);

test("toasts are newest first and capped at three visible", () => {
  let s = [];
  for (const id of ["a", "b", "c"]) s = toastReducer(s, { type: "add", toast: mk(id) });
  assert.deepEqual(visible(s), ["c", "b", "a"]);
  s = toastReducer(s, { type: "add", toast: mk("d") });
  assert.equal(MAX_TOASTS, 3);
  assert.deepEqual(visible(s), ["d", "c", "b"]);
  assert.equal(s.find((t) => t.id === "a")?.leaving, true, "oldest animates out");
});

test("leave marks one toast, remove drops it", () => {
  let s = [mk("a"), mk("b")];
  s = toastReducer(s, { type: "leave", id: "a" });
  assert.deepEqual(visible(s), ["b"]);
  assert.equal(s.length, 2);
  s = toastReducer(s, { type: "remove", id: "a" });
  assert.deepEqual(s.map((t) => t.id), ["b"]);
  assert.equal(toastReducer(s, { type: "remove", id: "nope" }).length, 1);
});

test("leaving toasts do not count against the cap", () => {
  let s = [mk("a"), mk("b"), mk("c")];
  s = toastReducer(s, { type: "leave", id: "b" });
  s = toastReducer(s, { type: "add", toast: mk("d") });
  assert.deepEqual(visible(s), ["d", "a", "c"]);
});

/* ---------- Stepper ---------- */

test("stepper progress counts done steps", () => {
  const p = stepperProgress([{ status: "done" }, { status: "done" }, { status: "current" }]);
  assert.deepEqual(p, { done: 2, total: 3, text: "2 of 3 done" });
  assert.deepEqual(stepperProgress([]), { done: 0, total: 0, text: "0 of 0 done" });
});

/* ---------- Roving index ---------- */

test("roving index wraps and supports Home/End", () => {
  assert.equal(rovingIndex(0, "ArrowRight", 3), 1);
  assert.equal(rovingIndex(2, "ArrowRight", 3), 0);
  assert.equal(rovingIndex(0, "ArrowLeft", 3), 2);
  assert.equal(rovingIndex(1, "Home", 3), 0);
  assert.equal(rovingIndex(1, "End", 3), 2);
  assert.equal(rovingIndex(1, "Enter", 3), null);
  assert.equal(rovingIndex(0, "ArrowRight", 0), null);
});

test("roving index honours orientation and rtl", () => {
  assert.equal(rovingIndex(0, "ArrowDown", 3, { orientation: "vertical" }), 1);
  assert.equal(rovingIndex(0, "ArrowRight", 3, { orientation: "vertical" }), null);
  assert.equal(rovingIndex(0, "ArrowLeft", 3, { rtl: true }), 1);
  assert.equal(rovingIndex(0, "ArrowRight", 3, { rtl: true }), 2);
});

/* ---------- Sheet swipe ---------- */

test("swipe closes past 80px or on a fast flick", () => {
  assert.equal(shouldDismissSwipe(80, 0), true);
  assert.equal(shouldDismissSwipe(79, 0.1), false);
  assert.equal(shouldDismissSwipe(20, 0.8), true);
  assert.equal(shouldDismissSwipe(10, 2), false, "tiny jitter is not a flick");
  assert.equal(shouldDismissSwipe(-200, 3), false, "upward never closes");
});
