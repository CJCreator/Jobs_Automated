# 0020. Design system and app shell redesign

- **Status:** Proposed (built on the redesign branch; three choices below await the owner)
- **Date:** 2026-12-27
- **Decided by:** open. The owner asked for the redesign (brief of 2026-12-27). The orchestrator chose the fonts, the mobile tab bar and the absence of a theme switch, and these need the owner's sign-off.

## Context

The app works and is accessible: axe is clean, targets are at least 24px, and it has a skip link and no sideways scroll at 360px. But it looks like a form-based prototype:

- The heading serif depends on the operating system. It is Iowan on macOS, Palatino on Windows and Georgia on Linux.
- Colours are hex values with no ramp. The dark tokens are written twice.
- There is no spacing, radius, elevation, z-index or motion scale.
- On mobile, the five-item menu is a hamburger at the top of the screen, far from the thumb.
- Several flows the owner asked for have no component: toasts with undo, dialogs and sheets, tabs or segmented controls, a stepper, and an account menu.

The owner asked for a full visual and interaction overhaul. Clarity and maintainability come before novelty.

## Decision

- **Tokens.** The single source is `apps/web/src/app/globals.css`. Colours are OKLCH on a warm-tinted neutral ramp, with one indigo accent and semantic ok, warn and danger colours. There are separate light and dark sets, and the dark set is declared once. The scales cover spacing (8pt), type, radius, elevation, z-index and motion. The full spec is in `apps/web/docs/design-system.md`. Components use only tokens, never raw colours.
- **Fonts.** Two self-hosted variable fonts:
  - Inter Variable for the interface, with tabular numerals for data;
  - Source Serif 4 Variable for headings, using its optical-size axis.

  Both come from `@fontsource-variable/*` (OFL-1.1) and load through `next/font/local`, so the CSP `font-src 'self'` holds and the Docker build needs no network.
- **Theme.** The theme follows the operating system (`prefers-color-scheme`), and the light and dark token sets are kept at parity. There is no in-app switch. A stored preference would be a new item of browser storage that the locked privacy notice would have to name, and amending the notice means asking every user for consent again. A switch can be added later together with a notice change. AI keys are untouched (ADR 0003).
- **App shell.**
  - **768px and wider:** a sticky, translucent top bar holds the five destinations and an account menu. The menu has the email, the AI in use and sign out.
  - **Narrower:** a compact top bar, plus a fixed bottom tab bar for the five destinations that respects the safe area.

  The hamburger menu goes.
- **Primitives.** No UI library is added. Overlays use the native `<dialog>` (`showModal`) for focus trapping and inertness.
- **Out of scope:**
  - The exported resume HTML and PDF template (`src/lib/resume-html.mjs`), which is product output, not app chrome.
  - The fact gate's behaviour. Accept stays hard-disabled on blocked lines, and accept and export get no optimistic UI.
  - Real erasures (account deletion and resume-text deletion), which keep their typed confirmation. Undo is used only where the action can be reversed.
- **Not built.** The app has no surface yet for these, so they are recorded as trade-offs, not built speculatively:
  - command palette;
  - data tables and pagination;
  - drag and drop.

  The tracker (ADR 0007) is where data tables will first appear.

## Open for the owner

1. **Fonts:** Inter and Source Serif 4, self-hosted. The alternative is to keep system fonts and drop two dependencies.
2. **Mobile navigation:** a bottom tab bar replaces the hamburger menu.
3. **Theme:** no in-app light or dark switch. A stored preference would mean amending the locked privacy notice and asking every user for consent again.

## Consequences

- Every screen changes, so the e2e locators and screenshots in `apps/web/tests/e2e/run.mjs` must be updated in the test wave.
- A new quality harness, `npm run test:quality`, measures layout shift, reflow at 320px and 200% text, focus against sticky bars, forced colours, and visual regression against committed baselines.
- A token contrast test fails the build if any text pair drops below WCAG AA.
- Two new dependencies (fonts). Nothing new is stored in the browser, so the privacy notice is unchanged.
