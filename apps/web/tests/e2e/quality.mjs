// Quality harness (docs/design-system.md §12): layout shift, reflow, focus and
// visual regression on every screen state, against `next build && next start`.
//
//   npm run test:quality
//
//   QUALITY_ONLY=cls,reflow,focus,visual  run some checks only
//   UPDATE_BASELINES=1                    rewrite tests/e2e/baselines/ from this run
//   QUALITY_DEV=1                         use `next dev` (not the measured configuration)
//   QUALITY_SKIP_BUILD=1                  reuse the last .next-quality build
//
// It knows nothing about the UI beyond URLs, roles and computed styles. Data is
// written straight into a temporary embedded database and the session cookie is
// minted with Auth.js's `encode` (as prod-smoke does), because production mode
// refuses the development sign-in and the mock AI provider.
// Exits non-zero on any FAIL. Report: tests/e2e/quality-artifacts/report.json.

import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { encode } from "next-auth/jwt";
import { killTree } from "./helpers.mjs";
import {
  CHANGED_BUDGET,
  CLS_BUDGET,
  PIXEL_THRESHOLD,
  clsPasses,
  diffPasses,
  diffRgba,
  formatTable,
  isTransparentColor,
  parseOnly,
  shotName,
  sumCls,
  summarize,
} from "./quality-lib.mjs";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const artifactsDir = path.join(appDir, "tests", "e2e", "quality-artifacts");
const currentDir = path.join(artifactsDir, "current");
const diffDir = path.join(artifactsDir, "diff");
const baselineDir = path.join(appDir, "tests", "e2e", "baselines");
const nextBin = path.join(appDir, "node_modules", "next", "dist", "bin", "next");

const only = parseOnly(process.env.QUALITY_ONLY);
const DEV = process.env.QUALITY_DEV === "1";
const UPDATE = process.env.UPDATE_BASELINES === "1";
const DIST = DEV ? ".next-quality-dev" : ".next-quality";
const SECRET = "quality-test-secret-not-for-real-use-0123456789abcdef";
const COOKIE = "authjs.session-token";
const SEED_TIME = "2026-11-20T10:00:00+05:30";
const CLOCK_TIME = "2026-12-01T10:00:00+05:30";
const MAX_TAB_STOPS = 80;
const STILL_CSS = "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}";
const DEV_CSS = "nextjs-portal{display:none!important}";

const load = (rel) => import(pathToFileURL(path.join(appDir, rel)).href);

// ---------------------------------------------------------------------------
// Results

const results = [];
function record(check, screen, variant, status, detail = "", info = []) {
  results.push({ check, screen, variant, status, detail, ...(info.length ? { info } : {}) });
  console.log(`${status === "SKIP" ? "NOT TESTED" : status} ${check} ${screen}${variant ? ` [${variant}]` : ""}${detail ? `: ${detail}` : ""}`);
  if (status !== "PASS") for (const line of info.slice(0, 6)) console.log(`     ${line}`);
}

// ---------------------------------------------------------------------------
// Seed data

async function seed(dbDir) {
  const { createDb } = await load("src/lib/db/index.mjs");
  const repo = await load("src/lib/db/repo.mjs");
  const { AI_PURPOSE, STORAGE_PURPOSE, recordConsent } = await load("src/lib/db/consents.mjs");
  const { NOTICE_VERSION } = await load("src/lib/notice.mjs");
  const { normalizeFacts, tailorableLines } = await load("src/lib/facts.mjs");
  const { MOCK_RESUME } = await load("src/lib/llm/mock.mjs");

  const confirmed = true;
  const facts = normalizeFacts(
    {
      contact: { ...MOCK_RESUME.contact, confirmed },
      summary: { text: MOCK_RESUME.summary, confirmed },
      experience: MOCK_RESUME.experience.map((e) => ({ ...e, confirmed, bullets: e.bullets.map((text) => ({ text, confirmed })) })),
      education: MOCK_RESUME.education.map((e) => ({ ...e, confirmed })),
      skills: MOCK_RESUME.skills.map((name) => ({ name, confirmed })),
    },
    { trustConfirmed: true },
  );
  const bullets = tailorableLines(facts).filter((l) => l.kind === "bullet");
  const after = [
    "Cut month-end close time by 30% with SQL and Power BI reporting",
    "Led a team of 12 analysts across reporting",
    "Handled budgets of ₹2 crore using Tableau at Google",
  ];
  const suggestions = bullets.slice(0, 3).map((line, i) => ({
    id: `sug-quality-000${i + 1}`,
    ref: line.ref,
    kind: "bullet",
    context: line.context,
    before: line.text,
    after: after[i],
    rationale: "Matches the job's wording.",
    // The server recomputes every check on read; this stored one is never shown.
    check: { verdict: "pass", issues: [], advisory: [], engineRan: true },
    decision: "pending",
    finalText: after[i],
  }));

  const db = await createDb({ dataDir: dbDir });
  try {
    const full = await repo.upsertUserByEmail(db, { email: "asha.quality@example.com" });
    const empty = await repo.upsertUserByEmail(db, { email: "bala.quality@example.com" });
    await recordConsent(db, full.id, { noticeVersion: NOTICE_VERSION, purpose: STORAGE_PURPOSE });
    await recordConsent(db, full.id, { noticeVersion: NOTICE_VERSION, purpose: AI_PURPOSE, provider: "gemini" });
    await repo.saveResume(db, full.id, { filename: "asha-rao-resume.pdf", rawText: "Asha Rao. Senior Analyst at Infosys, 2019 to 2023." });
    await repo.saveFacts(db, full.id, facts);
    const job = await repo.createJob(db, full.id, {
      title: "Finance Analyst",
      company: "Zeta Fintech",
      jdText: "Zeta Fintech is hiring a Finance Analyst in Bengaluru to own month-end close and reporting. ".repeat(4),
    });
    const tailoring = await repo.createTailoring(db, full.id, { jobId: job.id, suggestions, provider: "gemini", model: "test-model" });
    // Screens may show these dates; pin them so screenshots do not change from day to day.
    for (const [table, columns] of [
      ["users", ["created_at", "last_seen_at"]],
      ["resumes", ["created_at"]],
      ["fact_bases", ["updated_at"]],
      ["jobs", ["created_at"]],
      ["tailorings", ["created_at", "updated_at"]],
      ["consents", ["accepted_at"]],
    ]) {
      await db.system.query(`UPDATE ${table} SET ${columns.map((c) => `${c} = $1`).join(", ")}`, [SEED_TIME]);
    }
    return { full, empty, tailoringId: tailoring.id };
  } finally {
    await db.close();
  }
}

// ---------------------------------------------------------------------------
// Server

const GENERATED = ["tsconfig.json", "next-env.d.ts"].map((name) => path.join(appDir, name));
const generated = GENERATED.map((file) => [file, fs.existsSync(file) ? fs.readFileSync(file) : null]);
function restoreGenerated() {
  for (const [file, content] of generated) {
    if (content === null) fs.rmSync(file, { force: true });
    else if (!fs.existsSync(file) || !fs.readFileSync(file).equals(content)) fs.writeFileSync(file, content);
  }
}

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "rolewright-quality-"));
let child = null;
let browser = null;
let serverOutput = "";
let base = "";

process.once("exit", () => {
  killTree(child);
  restoreGenerated();
  fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(signal, () => process.exit(130));

const freePort = () =>
  new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });

function serverEnv() {
  const env = {
    ...process.env,
    BUILD_DIST: DIST,
    CAREER_OPS_CODE_ROOT: process.env.CAREER_OPS_CODE_ROOT || path.resolve(appDir, "../../packages/engine"),
    AUTH_SECRET: SECRET,
    ROLEWRIGHT_RATE_LIMIT_KEY: "quality-test-rate-limit-key-not-for-real-use-0123456789",
    ROLEWRIGHT_DATA_DIR: path.join(dataDir, "pglite"),
    AUTH_URL: base,
    NEXT_TELEMETRY_DISABLED: "1",
  };
  for (const k of ["NODE_ENV", "K_SERVICE", "ROLEWRIGHT_DEPLOYED", "ROLEWRIGHT_DEV_LOGIN", "ROLEWRIGHT_ALLOW_MOCK_LLM", "DATABASE_URL", "AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "AUTH_RESEND_KEY", "EMAIL_FROM", "CAREER_OPS_ROOT", "CAREER_OPS_DATA_DIR"]) {
    delete env[k];
  }
  if (DEV) {
    env.ROLEWRIGHT_DEV_LOGIN = "1";
  } else {
    env.NODE_ENV = "production";
    // Placeholders so /sign-in renders its real Google and email forms. Nothing is ever submitted.
    env.AUTH_GOOGLE_ID = "quality-placeholder";
    env.AUTH_GOOGLE_SECRET = "quality-placeholder";
    env.AUTH_RESEND_KEY = "quality-placeholder";
    env.EMAIL_FROM = "Rolewright <noreply@example.com>";
  }
  return env;
}

function build() {
  return new Promise((resolve, reject) => {
    let out = "";
    const proc = spawn(process.execPath, [nextBin, "build"], { cwd: appDir, env: serverEnv(), stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    proc.stdout.on("data", (d) => (out += d));
    proc.stderr.on("data", (d) => (out += d));
    proc.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`next build failed (code ${code}).\n${out.slice(-4000)}`))));
  });
}

async function startServer(port) {
  child = spawn(process.execPath, [nextBin, DEV ? "dev" : "start", "-p", String(port)], { cwd: appDir, env: serverEnv(), stdio: ["ignore", "pipe", "pipe"], windowsHide: true, detached: process.platform !== "win32" });
  child.stdout.on("data", (d) => (serverOutput += d));
  child.stderr.on("data", (d) => (serverOutput += d));
  console.log(`server pid ${child.pid} on ${base} (next ${DEV ? "dev" : "start"})`);
  const deadline = Date.now() + 240_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`the server exited early (code ${child.exitCode}).\n${serverOutput.slice(-3000)}`);
    try {
      const res = await fetch(`${base}/api/auth/csrf`, { signal: AbortSignal.timeout(120_000) });
      if (res.status === 200) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`the server did not answer in time.\n${serverOutput.slice(-3000)}`);
}

// ---------------------------------------------------------------------------
// Pages

const cookies = {};

async function newPage(screen, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, locale: "en-IN", timezoneId: "Asia/Kolkata", colorScheme: "light", baseURL: base, ...options });
  if (screen.user) await context.addCookies([{ name: COOKIE, value: cookies[screen.user], url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  return { context, page };
}

/**
 * Load a screen and wait for it to settle. Throws when what loaded is not the
 * screen asked for (a redirect, a wrong status, a failed data request), so a
 * check never passes on the wrong page. Returns notes for the report.
 */
async function open(page, screen) {
  const bad = [];
  const onResponse = (res) => {
    const url = new URL(res.url());
    if (url.pathname.startsWith("/api/") && res.status() >= 400) bad.push(`${res.request().method()} ${url.pathname} answered ${res.status()}`);
  };
  page.on("response", onResponse);
  try {
    const response = await page.goto(screen.path, { waitUntil: "load", timeout: 120_000 });
    const notes = [];
    await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => notes.push("the network did not go idle within 60s"));
    await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 30_000 }).catch(() => notes.push("an aria-busy element was still there after 30s"));
    const status = response?.status();
    const landed = new URL(page.url()).pathname;
    if (landed !== screen.path) throw new Error(`asked for ${screen.path}, landed on ${landed}`);
    if (status !== (screen.status ?? 200)) throw new Error(`${screen.path} answered ${status}`);
    const fatal = bad.filter((b) => /answered (401|403|429|5\d\d)$/.test(b));
    if (fatal.length) throw new Error(fatal.join("; "));
    return [...notes, ...bad];
  } finally {
    page.off("response", onResponse);
  }
}

/** Run one unit of a check; a thrown error is that unit's FAIL, and the run continues. */
async function guarded(check, screen, variant, options, fn) {
  let context;
  try {
    const opened = await newPage(screen, options);
    context = opened.context;
    await fn(opened.page);
  } catch (err) {
    record(check, screen.name, variant, "FAIL", String(err?.message ?? err).split("\n")[0].slice(0, 300));
  } finally {
    await context?.close().catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// 1. Layout shift

function observeShifts() {
  const describe = (node) => {
    if (!node) return "(removed node)";
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el) return node.nodeName;
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 3).join(".") : "";
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""} "${(el.textContent || "").trim().slice(0, 40)}"`;
  };
  const box = (r) => `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`;
  const take = (entries) => {
    for (const e of entries) {
      window.__shifts.push({
        value: e.value,
        hadRecentInput: e.hadRecentInput,
        at: Math.round(e.startTime),
        sources: (e.sources || []).map((s) => `${describe(s.node)} ${box(s.previousRect)} -> ${box(s.currentRect)}`),
      });
    }
  };
  window.__shifts = [];
  const observer = new PerformanceObserver((list) => take(list.getEntries()));
  observer.observe({ type: "layout-shift", buffered: true });
  window.__flushShifts = () => take(observer.takeRecords());
}

async function measureShifts(page, screen, variant, notes) {
  await page.waitForTimeout(1000);
  const entries = await page.evaluate(() => {
    window.__flushShifts();
    return window.__shifts;
  });
  const { value, counted } = sumCls(entries);
  const info = [...notes, ...counted.sort((a, b) => b.value - a.value).slice(0, 5).map((e) => `${e.value.toFixed(4)} at ${e.at}ms: ${e.sources.join(" | ") || "(no source)"}`)];
  record("cls", screen.name, variant, clsPasses(value) ? "PASS" : "FAIL", `${value.toFixed(4)} (budget ${CLS_BUDGET})`, info);
}

async function checkCls(screen) {
  await guarded("cls", screen, "1280 warm", {}, async (page) => {
    await page.addInitScript(observeShifts);
    await open(page, screen);
    const notes = await open(page, screen);
    await measureShifts(page, screen, "1280 warm", notes);
  });
  await guarded("cls", screen, "360 cold, 4x CPU, slow 4G", { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }, async (page) => {
    await page.addInitScript(observeShifts);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    // Throughput is in bytes per second: 1.6 Mbps down, 750 kbps up.
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const notes = await open(page, screen);
    await measureShifts(page, screen, "360 cold, 4x CPU, slow 4G", notes);
  });
}

// ---------------------------------------------------------------------------
// 2. Reflow

function inspectLayout() {
  const root = document.documentElement;
  const name = (el) => {
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 4).join(".") : "";
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""} "${(el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
  };
  const wide = [];
  const clipped = [];
  const allowed = [];
  const scrolls = root.scrollWidth > root.clientWidth + 1;
  for (const el of document.body.querySelectorAll("*")) {
    if (el.namespaceURI !== "http://www.w3.org/1999/xhtml" || ["SCRIPT", "STYLE", "SELECT", "OPTION", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) continue;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const rect = el.getBoundingClientRect();
    if (scrolls && rect.right > root.clientWidth + 1 && wide.length < 5) wide.push(`${name(el)} ends at ${Math.round(rect.right)}px`);
    const hides = (v) => v === "hidden" || v === "clip";
    const x = hides(style.overflowX) && el.scrollWidth > el.clientWidth + 1;
    const y = hides(style.overflowY) && el.scrollHeight > el.clientHeight + 1;
    if (!(x || y) || !(el.textContent || "").trim()) continue;
    // Visually-hidden text (.sr-only and its relatives) is clipped on purpose.
    if (el.classList.contains("sr-only") || (el.clientWidth <= 1 && el.clientHeight <= 1)) continue;
    const line = `${name(el)} shows ${el.clientWidth}x${el.clientHeight} of ${el.scrollWidth}x${el.scrollHeight}`;
    const cls = typeof el.className === "string" ? el.className : "";
    const deliberate = el.hasAttribute("title") || el.classList.contains("truncate") || cls.includes("line-clamp-") || Number(style.webkitLineClamp) > 0;
    (deliberate ? allowed : clipped).push(line);
  }
  return { scroll: root.scrollWidth, client: root.clientWidth, wide, clipped, allowed };
}

async function checkReflow(screen) {
  await guarded("reflow", screen, "320x640", { viewport: { width: 320, height: 640 } }, async (page) => {
    await open(page, screen);
    const r = await page.evaluate(inspectLayout);
    record("reflow", screen.name, "320x640", r.scroll <= r.client + 1 ? "PASS" : "FAIL", `scrollWidth ${r.scroll}, clientWidth ${r.client}`, r.wide);
  });
  await guarded("reflow", screen, "1280, text 200%", {}, async (page) => {
    await open(page, screen);
    await page.addStyleTag({ content: "html{font-size:200%!important}" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const r = await page.evaluate(inspectLayout);
    const ok = r.scroll <= r.client + 1 && r.clipped.length === 0;
    const info = [...r.wide, ...r.clipped.map((c) => `clipped: ${c}`), ...r.allowed.map((c) => `allowed truncation: ${c}`)];
    record("reflow", screen.name, "1280, text 200%", ok ? "PASS" : "FAIL", `scrollWidth ${r.scroll}, clientWidth ${r.client}, ${r.clipped.length} clipped`, info);
  });
}

// ---------------------------------------------------------------------------
// 3. Focus

/** Inspect the focused element. Runs in the page; null when focus left the document's content. */
function inspectFocus(forced) {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return null;
  window.__seen ??= new WeakSet();
  if (window.__seen.has(el)) return { repeat: true };
  window.__seen.add(el);

  const label = (node) => `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""} "${String(node.innerText || node.getAttribute("aria-label") || node.value || "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
  const outlined = (node, pseudo) => {
    const s = getComputedStyle(node, pseudo);
    if (pseudo && (s.content === "none" || s.content === "normal")) return false;
    return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && !window.__isTransparent(s.outlineColor);
  };
  const tiny = () => {
    const r = el.getBoundingClientRect();
    return r.width <= 2 || r.height <= 2 || getComputedStyle(el).opacity === "0";
  };
  // A visually hidden control, or a stretched link, draws its ring on a stand-in.
  const standIn = el.tagName === "INPUT" ? (el.closest("label") ?? el.labels?.[0] ?? el.nextElementSibling) : null;
  let visible = outlined(el) || outlined(el, "::after") || Boolean(standIn && outlined(standIn));
  if (!visible && !forced) {
    // A box-shadow counts only if focusing changes it (a card's resting shadow is not a focus ring).
    const nodes = [el, standIn].filter(Boolean);
    const shadows = () => nodes.map((n) => getComputedStyle(n).boxShadow);
    const focused = shadows();
    el.blur();
    const resting = shadows();
    el.focus({ preventScroll: true, focusVisible: true });
    visible = focused.some((s, i) => s !== "none" && s !== resting[i]);
  }

  const target = tiny() && standIn ? standIn : el;
  const r = target.getClientRects()[0] ?? target.getBoundingClientRect();
  const dx = Math.min(4, r.width / 4);
  const dy = Math.min(4, r.height / 4);
  const points = [
    [r.left + r.width / 2, r.top + r.height / 2],
    [r.left + dx, r.top + dy],
    [r.right - dx, r.top + dy],
    [r.left + dx, r.bottom - dy],
    [r.right - dx, r.bottom - dy],
  ].filter(([x, y]) => x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight);
  const coverAt = ([x, y]) => {
    const hit = document.elementFromPoint(x, y);
    if (!hit || target.contains(hit) || hit.contains(target) || el.contains(hit)) return null;
    for (let n = hit; n; n = n.parentElement) {
      const position = getComputedStyle(n).position;
      if ((position === "fixed" || position === "sticky") && !n.contains(target)) return n;
    }
    return null;
  };
  const covers = points.map(coverAt);
  const covered = covers.filter(Boolean);
  return {
    name: label(el),
    skip: el.matches('a[href="#main"]'),
    visible,
    offscreen: points.length === 0,
    obscured: points.length > 0 && covered.length === points.length,
    partly: covered.length > 0 && covered.length < points.length,
    by: covered[0] ? label(covered[0]) : "",
  };
}

const FOCUS_MODES = [
  { variant: "1280 light", options: {} },
  { variant: "1280 dark", options: { colorScheme: "dark" } },
  { variant: "1280 forced colours", options: { forcedColors: "active" }, forced: true },
  { variant: "360 light", options: { viewport: { width: 360, height: 640 } } },
];

async function checkFocus(screen) {
  for (const mode of FOCUS_MODES) {
    await guarded("focus", screen, mode.variant, mode.options, async (page) => {
      await page.addInitScript(`window.__isTransparent = ${isTransparentColor.toString()};`);
      await open(page, screen);
      await page.addStyleTag({ content: STILL_CSS + (DEV ? DEV_CSS : "") });
      const problems = [];
      const partly = [];
      let stops = 0;
      let ended = false;
      for (let i = 0; i < MAX_TAB_STOPS; i++) {
        await page.keyboard.press("Tab");
        const at = await page.evaluate(inspectFocus, Boolean(mode.forced));
        if (!at || at.repeat) {
          ended = true;
          break;
        }
        stops++;
        if (i === 0 && !at.skip) problems.push(`the first Tab landed on ${at.name}, not the skip link a[href="#main"]`);
        if (!at.visible) problems.push(`stop ${i + 1}: no visible focus indicator on ${at.name}`);
        if (at.offscreen) problems.push(`stop ${i + 1}: ${at.name} is outside the viewport`);
        if (at.obscured) problems.push(`stop ${i + 1}: ${at.name} is hidden under ${at.by}`);
        if (at.partly) partly.push(`stop ${i + 1}: ${at.name} is partly under ${at.by}`);
      }
      if (stops === 0) problems.push("Tab reached nothing");
      const detail = `${stops} stops${ended ? "" : ` (stopped at the ${MAX_TAB_STOPS} limit)`}, ${problems.length} problem${problems.length === 1 ? "" : "s"}`;
      record("focus", screen.name, mode.variant, problems.length ? "FAIL" : "PASS", detail, [...problems, ...partly]);
    });
  }
}

// ---------------------------------------------------------------------------
// 4. Visual regression

const SHOTS = [
  { width: 360, height: 740, scheme: "light" },
  { width: 1280, height: 800, scheme: "light" },
  { width: 1280, height: 800, scheme: "dark" },
];

let differ = null;
async function compare(baselineFile, currentFile, diffFile) {
  const a = fs.readFileSync(baselineFile);
  const b = fs.readFileSync(currentFile);
  if (a.equals(b)) return { ok: true, detail: "identical" };
  differ ??= await (await browser.newContext()).newPage();
  const out = await differ.evaluate(
    async ({ a, b, threshold, fn }) => {
      const decode = async (data) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const g = canvas.getContext("2d", { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        return { canvas, g, pixels: g.getImageData(0, 0, canvas.width, canvas.height) };
      };
      const left = await decode(a);
      const right = await decode(b);
      if (left.canvas.width !== right.canvas.width || left.canvas.height !== right.canvas.height) {
        return { sizes: [`${left.canvas.width}x${left.canvas.height}`, `${right.canvas.width}x${right.canvas.height}`] };
      }
      const diff = new Function(`return (${fn})`)();
      const r = diff(left.pixels.data, right.pixels.data, threshold);
      right.g.putImageData(new ImageData(r.out, right.canvas.width, right.canvas.height), 0, 0);
      return { changed: r.changed, total: r.total, png: r.changed ? right.canvas.toDataURL("image/png").split(",")[1] : null };
    },
    { a: a.toString("base64"), b: b.toString("base64"), threshold: PIXEL_THRESHOLD, fn: diffRgba.toString() },
  );
  if (out.sizes) return { ok: false, detail: `size changed: baseline ${out.sizes[0]}, now ${out.sizes[1]}` };
  const ok = diffPasses(out.changed, out.total);
  if (!ok) fs.writeFileSync(diffFile, Buffer.from(out.png, "base64"));
  return { ok, detail: `${((out.changed / out.total) * 100).toFixed(3)}% of pixels changed (budget ${CHANGED_BUDGET * 100}%)${ok ? "" : `, see ${path.relative(appDir, diffFile)}`}` };
}

async function checkVisual(screen) {
  for (const shot of SHOTS) {
    const variant = `${shot.width} ${shot.scheme}`;
    const options = { viewport: { width: shot.width, height: shot.height }, colorScheme: shot.scheme, reducedMotion: "reduce" };
    await guarded("visual", screen, variant, options, async (page) => {
      await page.clock.install({ time: new Date(CLOCK_TIME) });
      const notes = await open(page, screen);
      await page.addStyleTag({ content: STILL_CSS + (DEV ? DEV_CSS : "") });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      const name = shotName(screen.name, shot.width, shot.scheme);
      const file = path.join(currentDir, name);
      await page.screenshot({ path: file, fullPage: true, animations: "disabled", caret: "hide" });
      const baseline = path.join(baselineDir, name);
      if (UPDATE) {
        fs.copyFileSync(file, baseline);
        record("visual", screen.name, variant, "SKIP", "baseline written, nothing compared", notes);
      } else if (!fs.existsSync(baseline)) {
        record("visual", screen.name, variant, "SKIP", "not tested (no baseline)", notes);
      } else {
        const { ok, detail } = await compare(baseline, file, path.join(diffDir, name));
        record("visual", screen.name, variant, ok ? "PASS" : "FAIL", detail, notes);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Run

const CHECK_FNS = { cls: checkCls, reflow: checkReflow, focus: checkFocus, visual: checkVisual };
const started = Date.now();
let crashed = null;

try {
  for (const dir of [currentDir, diffDir]) fs.rmSync(dir, { recursive: true, force: true });
  for (const dir of [currentDir, diffDir, baselineDir]) fs.mkdirSync(dir, { recursive: true });
  const port = await freePort();
  base = `http://localhost:${port}`;
  const { full, empty, tailoringId } = await seed(path.join(dataDir, "pglite"));
  for (const [key, user] of Object.entries({ full, empty })) {
    cookies[key] = await encode({ token: { sub: user.id, uid: user.id, email: user.email }, secret: SECRET, salt: COOKIE, maxAge: 7200 });
  }
  if (!DEV && !(process.env.QUALITY_SKIP_BUILD === "1" && fs.existsSync(path.join(appDir, DIST, "BUILD_ID")))) {
    console.log(`next build into ${DIST}`);
    fs.rmSync(path.join(appDir, DIST), { recursive: true, force: true });
    await build();
  }
  await startServer(port);
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || "/opt/pw-browsers/chromium" });

  const signedOut = [
    { name: "landing", path: "/" },
    { name: "sign-in", path: "/sign-in" },
    { name: "privacy", path: "/privacy" },
    { name: "not-found", path: "/this-page-does-not-exist", status: 404 },
  ];
  const signedIn = [
    { name: "app-home", path: "/app" },
    { name: "app-resume", path: "/app/resume" },
    { name: "app-tailor", path: "/app/tailor" },
    { name: "app-review", path: `/app/tailor/${tailoringId}` },
    { name: "app-key", path: "/app/key" },
    { name: "app-privacy", path: "/app/privacy" },
  ].map((s) => ({ ...s, user: "full" }));
  const blank = [
    { name: "empty-home", path: "/app" },
    { name: "empty-resume", path: "/app/resume" },
    { name: "empty-tailor", path: "/app/tailor" },
  ].map((s) => ({ ...s, user: "empty" }));
  const screens = [...signedOut, ...signedIn, ...blank];

  if (DEV) {
    console.log("compiling routes (next dev)");
    for (const screen of screens) {
      const { context, page } = await newPage(screen);
      await open(page, screen).catch(() => {});
      await context.close();
    }
  }
  for (const check of only) {
    console.log(`\n== ${check}`);
    for (const screen of screens) await CHECK_FNS[check](screen);
  }
} catch (err) {
  crashed = String(err?.stack ?? err);
  console.error(`FAIL harness: ${crashed}`);
} finally {
  await browser?.close().catch(() => {});
  killTree(child);
}

const summary = summarize(results);
const failed = results.filter((r) => r.status === "FAIL");
fs.mkdirSync(artifactsDir, { recursive: true });
fs.writeFileSync(
  path.join(artifactsDir, "report.json"),
  `${JSON.stringify({ server: DEV ? "next dev" : "next build && next start", only, updatedBaselines: UPDATE, seconds: Math.round((Date.now() - started) / 1000), crashed, summary, results }, null, 2)}\n`,
);
console.log(`\nServer: ${DEV ? "next dev (not the measured configuration)" : "next build && next start (production)"}`);
console.log(formatTable(summary));
if (failed.length) console.log(`\n${failed.length} failed:\n${failed.map((r) => `  ${r.check} ${r.screen} [${r.variant}]: ${r.detail}`).join("\n")}`);
console.log(`\n${crashed || failed.length ? "FAIL" : "PASS"} in ${Math.round((Date.now() - started) / 1000)}s. Report: tests/e2e/quality-artifacts/report.json`);
process.exit(crashed || failed.length ? 1 : 0);
