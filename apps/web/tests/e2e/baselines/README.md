# Visual regression baselines

`npm run test:quality` compares full-page screenshots with the PNGs in this folder,
one per screen at 360 light, 1280 light and 1280 dark, named `<screen>--<width>-<scheme>.png`.
A screen with no baseline is reported as "not tested", not as a pass.

## Updating (an explicit review act)

1. Run `QUALITY_ONLY=visual npm run test:quality`.
2. Look at each failure: `tests/e2e/quality-artifacts/diff/` marks changed pixels in magenta,
   and `quality-artifacts/current/` holds the new screenshots.
3. Only if every change is intended, run `UPDATE_BASELINES=1 QUALITY_ONLY=visual npm run test:quality`.
4. Open the changed PNGs, then commit them in their own commit with the reason.

Delete a baseline when its screen is removed: the harness does not prune them.

A pixel counts as changed when any channel differs by more than 24. A screen fails when more
than 0.1% of its pixels changed, or its size changed. Make and compare baselines on the same
machine image: fonts, GPU and Chromium version move anti-aliasing.

## How the harness runs

- **Server:** `next build` then `next start` (production), built into `.next-quality`.
  Production refuses `ROLEWRIGHT_DEV_LOGIN` and `ROLEWRIGHT_ALLOW_MOCK_LLM`, so the harness seeds
  a temporary database directly and mints the session cookie itself. No AI provider is called.
  `/sign-in` renders with placeholder Google and email settings; nothing is submitted.
  `QUALITY_DEV=1` uses `next dev` instead (it hides the dev badge; its numbers do not count).
- **AI key:** it lives only in page memory, so screens opened by URL show the no-key state.
  `/app/tailor` therefore shows only its "Add your AI key" gate (not the form), and `/app/resume`
  shows the upload gated the same way. States reached by interaction (a saved key, the tailor form,
  errors, dialogs) are not covered.
- **Sticky and fixed bars** appear in full-page screenshots where they sit in the first viewport,
  so they cover content further down the image. This is deterministic.
- **Zoom:** the 320px viewport is the equivalent of 1280px at 400% zoom. Text-only zoom is the
  separate 200% root font size run.
- **Chromium:** `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, else `/opt/pw-browsers/chromium`.
- **Options:** `QUALITY_ONLY=cls,reflow,focus,visual`, `QUALITY_SKIP_BUILD=1`.
