import assert from "node:assert/strict";
import test from "node:test";
import {
  CHECKS,
  clsPasses,
  diffPasses,
  diffRgba,
  formatTable,
  isTransparentColor,
  parseOnly,
  shotName,
  sumCls,
  summarize,
} from "./e2e/quality-lib.mjs";

test("parseOnly: empty means all, order is fixed, unknown names throw", () => {
  assert.deepEqual(parseOnly(""), CHECKS);
  assert.deepEqual(parseOnly(undefined), CHECKS);
  assert.deepEqual(parseOnly("visual, CLS"), ["cls", "visual"]);
  assert.throws(() => parseOnly("cls,focuss"), /unknown check focuss/);
});

test("sumCls ignores shifts that followed input", () => {
  const { value, counted } = sumCls([
    { value: 0.01, hadRecentInput: false },
    { value: 0.5, hadRecentInput: true },
    { value: 0.005, hadRecentInput: false },
  ]);
  assert.ok(Math.abs(value - 0.015) < 1e-12);
  assert.equal(counted.length, 2);
  assert.equal(sumCls([]).value, 0);
  assert.ok(clsPasses(0.0199));
  assert.ok(!clsPasses(0.02));
});

test("isTransparentColor reads legacy and slash alpha", () => {
  for (const c of ["transparent", "rgba(0, 0, 0, 0)", "oklch(0.4 0.15 275 / 0)", "color(srgb 0 0 0 / 0%)"]) assert.ok(isTransparentColor(c), c);
  for (const c of ["rgb(0, 0, 0)", "rgb(10, 20, 0)", "rgba(0, 0, 0, 0.5)", "oklch(0.4 0.15 0)", "oklch(0.4 0.15 275 / 0.4)"]) assert.ok(!isTransparentColor(c), c);
});

test("diffRgba counts pixels over the per-channel threshold and marks them", () => {
  const a = Uint8ClampedArray.from([0, 0, 0, 255, 100, 100, 100, 255, 10, 10, 10, 255]);
  const b = Uint8ClampedArray.from([0, 0, 0, 255, 124, 100, 100, 255, 10, 35, 10, 255]);
  const { changed, total, out } = diffRgba(a, b, 24);
  assert.equal(total, 3);
  assert.equal(changed, 1, "a difference of exactly 24 is not a change");
  assert.deepEqual([...out.slice(8, 12)], [255, 0, 255, 255]);
  assert.throws(() => diffRgba(a, b.slice(4), 24), /same length/);
});

test("diffRgba is self-contained, so it can run in the page", () => {
  const rebuilt = new Function(`return (${diffRgba.toString()})`)();
  assert.equal(rebuilt([0, 0, 0, 255], [255, 0, 0, 255], 24).changed, 1);
});

test("diffPasses allows at most 0.1% changed pixels", () => {
  assert.ok(diffPasses(1, 1000));
  assert.ok(!diffPasses(2, 1000));
  assert.ok(!diffPasses(0, 0));
});

test("summary, table and screenshot names", () => {
  const summary = summarize([
    { check: "cls", status: "PASS" },
    { check: "cls", status: "FAIL" },
    { check: "visual", status: "SKIP" },
  ]);
  assert.deepEqual(summary, { cls: { pass: 1, fail: 1, skip: 0 }, visual: { pass: 0, fail: 0, skip: 1 } });
  assert.match(formatTable(summary), /^check\s+pass\s+fail\s+not tested\ncls\s+1\s+1\s+0/);
  assert.equal(shotName("app-home", 360, "light"), "app-home--360-light.png");
});
