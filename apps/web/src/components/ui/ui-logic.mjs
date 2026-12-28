// Pure helpers behind the UI components in this folder. Plain JS with JSDoc
// types, so `node --test` can import them without a TypeScript step
// (tests/ui-components.test.mjs). No React, no DOM.

/* ---------- Avatar ---------- */

/**
 * Fixed avatar palette: six OKLCH background and foreground pairs, the same in
 * both themes because the avatar is a self-contained chip. Every pair reaches
 * WCAG AA (4.5:1) for its initials; tests/ui-components.test.mjs converts each
 * pair to sRGB and checks it. Hues avoid the pure ok-green and danger-red of
 * the status tokens so an avatar never reads as a status.
 */
export const AVATAR_PALETTE = Object.freeze([
  { bg: "oklch(92% 0.04 275)", fg: "oklch(36% 0.12 275)" }, // indigo
  { bg: "oklch(92% 0.04 200)", fg: "oklch(36% 0.07 200)" }, // teal
  { bg: "oklch(93% 0.05 85)", fg: "oklch(38% 0.08 70)" }, // ochre
  { bg: "oklch(92% 0.04 340)", fg: "oklch(38% 0.12 340)" }, // rose
  { bg: "oklch(92% 0.04 245)", fg: "oklch(36% 0.1 245)" }, // blue
  { bg: "oklch(92% 0.04 305)", fg: "oklch(36% 0.12 305)" }, // violet
]);

/** @param {string} email */
function localPart(email) {
  const raw = String(email ?? "").trim();
  const at = raw.indexOf("@");
  const local = at === -1 ? raw : raw.slice(0, at);
  return local.split("+")[0];
}

/**
 * Initials from the email's local part: the first letter of up to two parts
 * separated by dots or underscores, uppercased. "priya.sharma@x.in" -> "PS",
 * "ravi@x.in" -> "R". Falls back to "?" when there is nothing to use.
 * @param {string} email
 * @returns {string}
 */
export function initialsFromEmail(email) {
  const parts = localPart(email).split(/[._]+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((p) => Array.from(p)[0] ?? "").join("");
  return letters ? letters.toLocaleUpperCase("en-IN") : "?";
}

/**
 * Deterministic palette index for an email (case-insensitive), so the same
 * person always gets the same colour.
 * @param {string} email
 * @returns {number} index into AVATAR_PALETTE
 */
export function avatarTone(email) {
  const s = String(email ?? "").trim().toLowerCase();
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h % AVATAR_PALETTE.length;
}

/* ---------- Hotkeys ---------- */

/**
 * @typedef {{ key: string, at: number }} PendingKey
 * @typedef {{ match: string | null, pending: PendingKey | null }} HotkeyStep
 */

/**
 * Resolve one key press against a list of bindings. A binding is a single key
 * ("j") or a two-key sequence ("g h"). A pending first key wins over a
 * single-key binding for the second key, so with "g k" and "k" bound, "g" then
 * "k" gives "g k". The sequence expires after `windowMs`.
 * @param {readonly string[]} bindings
 * @param {PendingKey | null} pending
 * @param {string} key the pressed key, as KeyboardEvent.key
 * @param {number} now milliseconds
 * @param {number} [windowMs]
 * @returns {HotkeyStep}
 */
export function matchHotkey(bindings, pending, key, now, windowMs = 1000) {
  const k = key.length === 1 ? key.toLowerCase() : key;
  const live = pending && now - pending.at <= windowMs ? pending : null;
  if (live) {
    const seq = `${live.key} ${k}`;
    if (bindings.includes(seq)) return { match: seq, pending: null };
  }
  const startsSequence = bindings.some((b) => b.startsWith(`${k} `));
  if (startsSequence) return { match: null, pending: { key: k, at: now } };
  if (bindings.includes(k)) return { match: k, pending: null };
  return { match: null, pending: null };
}

/* ---------- Toasts ---------- */

export const MAX_TOASTS = 3;

/**
 * @typedef {"info" | "ok" | "warn" | "danger"} ToastTone
 * @typedef {{ id: string, title: string, description?: string, tone: ToastTone,
 *   action?: { label: string, onClick: () => void }, duration: number, leaving: boolean }} ToastItem
 * @typedef {{ type: "add", toast: ToastItem } | { type: "leave", id: string } | { type: "remove", id: string }} ToastAction
 */

/**
 * Toast queue, newest first. Adding a fourth visible toast marks the oldest
 * as leaving so it can animate out; "remove" drops it once the exit ends.
 * @param {ToastItem[]} state
 * @param {ToastAction} action
 * @returns {ToastItem[]}
 */
export function toastReducer(state, action) {
  switch (action.type) {
    case "add": {
      const next = [{ ...action.toast, leaving: false }, ...state];
      let visible = 0;
      return next.map((t) => {
        if (t.leaving) return t;
        visible += 1;
        return visible > MAX_TOASTS ? { ...t, leaving: true } : t;
      });
    }
    case "leave":
      return state.map((t) => (t.id === action.id && !t.leaving ? { ...t, leaving: true } : t));
    case "remove":
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
}

/* ---------- Stepper ---------- */

/**
 * @param {readonly { status: "done" | "current" | "upcoming" }[]} steps
 * @returns {{ done: number, total: number, text: string }}
 */
export function stepperProgress(steps) {
  const total = steps.length;
  const done = steps.filter((s) => s.status === "done").length;
  return { done, total, text: `${done} of ${total} done` };
}

/* ---------- Roving focus ---------- */

/**
 * Next index for arrow-key navigation in a list of `count` items, wrapping at
 * the ends. Returns null for keys that do not move. In a horizontal list in a
 * right-to-left page, ArrowLeft moves forward.
 * @param {number} current
 * @param {string} key
 * @param {number} count
 * @param {{ orientation?: "horizontal" | "vertical", rtl?: boolean }} [opts]
 * @returns {number | null}
 */
export function rovingIndex(current, key, count, opts = {}) {
  if (count <= 0) return null;
  const { orientation = "horizontal", rtl = false } = opts;
  const fwd = orientation === "vertical" ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
  const back = orientation === "vertical" ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
  if (key === fwd) return (current + 1 + count) % count;
  if (key === back) return (current - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/* ---------- Sheet swipe ---------- */

export const SWIPE_DISTANCE_PX = 80;
export const SWIPE_FLICK_PX_PER_MS = 0.5;

/**
 * Whether a downward drag on a bottom sheet should close it: past 80px, or a
 * fast flick (at least 0.5px/ms) that has moved at least 16px.
 * @param {number} dy downward distance in px (negative is up)
 * @param {number} velocity px per ms, downward positive
 * @returns {boolean}
 */
export function shouldDismissSwipe(dy, velocity) {
  if (dy >= SWIPE_DISTANCE_PX) return true;
  return dy >= 16 && velocity >= SWIPE_FLICK_PX_PER_MS;
}
