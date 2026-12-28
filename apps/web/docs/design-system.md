# Rolewright design system

The decision record is ADR 0020. This file is the build contract: every value a component needs is named here. **Components use token classes only, never raw colours or arbitrary pixel values.** If something is missing, add a token to this file and to `globals.css`. Do not inline a value.

Character: calm, precise and trustworthy, like a good editor's desk. Warm paper neutrals, one ink-indigo accent, a serif voice for headings and a crisp sans for work. Colour carries status, never decoration.

## 1. Colour (OKLCH)

All tokens live in `src/app/globals.css` as CSS variables, exposed to Tailwind through `@theme inline`. Light is the default. Dark applies under `@media (prefers-color-scheme: dark)` and is declared **once**: no `.dark` or `.light` override classes, because there is no theme switch.

Accent discipline (60-30-10):

| Share | What | Tokens |
|---|---|---|
| ~60% | neutrals | `bg` |
| ~30% | surfaces and lines | `surface`, `line` |
| ≤10% | accent | `brand` |

Use `brand` only for the primary action, the current location, focus and links. Status colours appear only next to status text or icons.

| Token | Light | Dark | Use |
|---|---|---|---|
| `bg` | `oklch(98.2% 0.006 85)` | `oklch(16.5% 0.012 280)` | page |
| `surface` | `oklch(100% 0 0)` | `oklch(20.5% 0.014 280)` | cards, bars (elevation 1) |
| `surface-2` | `oklch(96.4% 0.008 85)` | `oklch(24% 0.016 280)` | sunken wells, hover, raised in dark (elevation 2) |
| `surface-3` | `oklch(100% 0 0)` | `oklch(27.5% 0.018 280)` | popovers, dialogs, toasts (elevation 3) |
| `ink` | `oklch(22% 0.018 280)` | `oklch(94% 0.008 280)` | body text |
| `muted` | `oklch(46% 0.018 280)` | `oklch(74% 0.014 280)` | secondary text (AA on `bg`, `surface` and `surface-2`) |
| `subtle` | `oklch(55% 0.016 280)` | `oklch(66% 0.014 280)` | placeholder and decorative only (AA on `bg` and `surface`); never the only carrier of information |
| `line` | `oklch(90.5% 0.012 85)` | `oklch(31% 0.016 280)` | hairline dividers, card borders |
| `line-strong` | `oklch(60% 0.016 280)` | `oklch(56% 0.016 280)` | input and checkbox borders (≥3:1 against the surface, WCAG 1.4.11) |
| `brand` | `oklch(40% 0.15 275)` | `oklch(76% 0.11 275)` | primary action, links, focus, current nav |
| `brand-hover` | `oklch(34% 0.15 275)` | `oklch(82% 0.09 275)` | primary hover |
| `brand-ink` | `oklch(99% 0 0)` | `oklch(18% 0.04 275)` | text on `brand` |
| `brand-soft` | `oklch(95% 0.028 275)` | `oklch(28% 0.06 275)` | selected backgrounds, soft chips |
| `ok` / `ok-soft` | `oklch(44% 0.1 160)` / `oklch(95.5% 0.035 160)` | `oklch(80% 0.12 160)` / `oklch(26% 0.04 160)` | checked against facts, saved |
| `warn` / `warn-soft` | `oklch(48% 0.11 60)` / `oklch(96% 0.04 80)` | `oklch(82% 0.11 75)` / `oklch(28% 0.045 70)` | needs attention |
| `danger` / `danger-soft` | `oklch(48% 0.17 25)` / `oklch(95.5% 0.03 20)` | `oklch(76% 0.13 22)` / `oklch(28% 0.06 22)` | blocked, error, destructive |
| `danger-ink` | `oklch(99% 0 0)` | `oklch(18% 0.04 22)` | text on `danger` |
| `add` / `remove` | `= ok-soft` / `= danger-soft` | same | diff marks (always with underline or strike) |
| `scrim` | `oklch(20% 0.02 280 / 0.45)` | `oklch(5% 0.01 280 / 0.6)` | behind dialogs and sheets |
| `focus` | `= brand` | `= brand` | focus ring |

Rules:

- Every foreground and background pair used for text must reach 4.5:1, or 3:1 for text of at least 24px, or at least 18.66px bold. `tests/design-tokens.test.mjs` parses `globals.css` and enforces the pairs listed there. Tune L until it passes.
- **Colour is never the only signal.** Status = icon + word + colour. Diffs = strike or underline + colour. Current nav = `aria-current` + weight + indicator bar.
- **Colour-blind safety.** ok and danger differ in lightness as well as hue, and always come with different icons (check versus block).
- **Forced colours.** Add `@media (forced-colors: active)` rules so that:
  - borders and focus rings use `CanvasText` or `Highlight`;
  - badges keep a visible border;
  - nothing relies on `background` alone.
- **Gradients.** Only one, a very low-chroma mesh behind the landing hero (`--hero-mesh`). It is never under body text below 4.5:1.

## 2. Typography

Fonts come from `@fontsource-variable/inter` and `@fontsource-variable/source-serif-4`, loaded with `next/font/local` in `src/app/layout.tsx` and exposed as `--font-sans` and `--font-serif`.

- **Sans (Inter):** all UI and body text, default features (the fontsource latin subset carries `tnum` but not `cv11` or `ss03`). ₹ (U+20B9) is outside the latin subset and renders in the system fallback; accepted. Data such as counts, dates, money and scores uses the `tabular` utility (`font-variant-numeric: tabular-nums`).
- **Serif (Source Serif 4):** h1 to h3 and display text only. `font-optical-sizing: auto`. Weight 600, with -0.01em tracking at 2xl and above.

Scale, fluid where marked (16px root, rem units, so browser font size and zoom scale it):

| Token | Size | Line height | Tracking | Use |
|---|---|---|---|---|
| `text-overline` | 0.75rem | 1rem | 0.08em, uppercase, 600 | section labels above titles |
| `text-xs` | 0.75rem | 1rem | 0.01em | meta, keyboard hints |
| `text-sm` | 0.875rem | 1.25rem | 0 | helper text, badges, table cells |
| `text-base` | 1rem | 1.5rem | 0 | body |
| `text-lg` | 1.125rem | 1.75rem | -0.005em | lead paragraph, card titles (sans) |
| `text-xl` | 1.25rem | 1.75rem | -0.01em | h3 (serif) |
| `text-2xl` | clamp(1.375rem, 1.2rem + 0.6vw, 1.625rem) | 1.25 | -0.01em | h2 (serif) |
| `text-3xl` | clamp(1.75rem, 1.4rem + 1.2vw, 2.25rem) | 1.15 | -0.015em | h1 / page title |
| `text-display` | clamp(2.25rem, 1.6rem + 2.6vw, 3.75rem) | 1.05 | -0.02em | landing hero only |

- **Measure.** Prose maxes out at `max-w-prose` (65ch). Helper text maxes out at 60ch.
- **Wrapping.** `text-wrap: balance` on h1 to h3. `text-wrap: pretty` on `p` and `li`, which prevents orphans.
- **Truncation.** A single-line truncate (`truncate`) is only for identifiers with a `title` or a full value nearby, such as an email or a job title in a list. Multi-line descriptions use `line-clamp-2` or `line-clamp-3`, always with the full text reachable.
- **Weights.** 400 body, 500 UI labels, 600 headings and buttons, 700 only for diff additions.

## 3. Space, layout and grid

8pt grid on Tailwind's 4px unit:

| Use | Tailwind steps | Pixels |
|---|---|---|
| Layout spacing | 2, 4, 6, 8, 10, 12, 16, 20, 24 | 8, 16, 24, 32, 40, 48, 64, 80, 96 |
| Tight icon and text gaps, chip padding | 1, 3 | 4, 12 |

Containers:

| Token | Width | Use |
|---|---|---|
| `--container-shell` | 72rem | header, footer, landing |
| `--container-page` | 56rem | most app pages |
| `--container-read` | 42rem | forms, sign-in, single-column reading |

Gutters (`px` on containers):

| Breakpoint | Gutter |
|---|---|
| base | 1rem (16px) |
| `sm` (640px) | 1.5rem (24px) |
| `lg` (1024px) | 2rem (32px) |

Vertical page rhythm:

- Page header to first section: `mt-8`.
- Between sections: `space-y-12` (48px) desktop, `space-y-10` mobile.
- Inside cards: `p-6` (24px) desktop, `p-4` (16px) below `sm`.

Grid: a 12-column CSS grid at `lg` and above for dashboards (home) and the landing page. Bento tiles on home and landing, whose spans are 4, 6, 8 or 12.

Breakpoints are Tailwind defaults. Mobile-first: `sm` 640px, `md` 768px (shell switches), `lg` 1024px, `xl` 1280px.

Use container queries (`@container`) for cards that appear in more than one width, such as the suggestion card, tiles and fact rows. They reflow on their own width, not the viewport's.

Safe areas: the bottom tab bar pads with `env(safe-area-inset-bottom)`, and `viewport-fit=cover` is set in the root viewport.

Scroll padding: `html { scroll-padding-top: calc(var(--header-h) + 16px); scroll-padding-bottom: calc(var(--tabbar-h) + 16px) }`. Combined with the sticky header and tab bar, this keeps a focused element from being hidden under a bar (WCAG 2.4.11).

## 4. Shape, depth and surface

Radius scale:

| Token | Size | Use |
|---|---|---|
| `rounded-xs` | 4px | diff marks, keyboard hints |
| `rounded-sm` | 6px | chips inside cards |
| `rounded-md` | 10px | buttons, inputs |
| `rounded-lg` | 14px | cards |
| `rounded-xl` | 20px | dialogs, sheets, hero panel |
| `rounded-full` | full | pills, avatars |

Concentric rule: inner radius = outer radius − padding. A 14px card with 4px inner padding gets a 10px inner button.

Elevation goes by surface plus shadow, in both themes. In dark, surfaces get lighter as they rise and shadows are mostly invisible, so borders do the work.

| Level | Surface | Border | Shadow (`--shadow-*`) | Use |
|---|---|---|---|---|
| 0 | `bg` | none | none | page |
| 1 | `surface` | `line` hairline | `--shadow-1`: `0 1px 2px oklch(20% 0.02 280 / 0.06)` + inset top highlight `inset 0 1px 0 oklch(100% 0 0 / 0.6)` (light only) | cards |
| 2 | `surface` / `surface-2` | `line` | `--shadow-2`: `0 1px 2px …/0.06, 0 4px 12px …/0.06` | sticky bars, hovered interactive cards |
| 3 | `surface-3` | `line` | `--shadow-3`: `0 2px 4px …/0.06, 0 12px 32px …/0.14` | popovers, toasts, dialogs |

Separation: prefer a hairline border between equal surfaces. Prefer whitespace to divider rules inside a card; use a `line` divider only between repeated rows.

Glass: only the sticky header and the tab bar get `bg-surface/80 backdrop-blur-md`, with a solid fallback under `@supports not (backdrop-filter: blur(1px))` and under forced colours.

Grain: none in the app. The landing hero mesh carries a 2% SVG noise data-URI, which keeps it from banding.

## 5. Z-index

| Token | Value | Layer |
|---|---|---|
| `z-base` | 0 | content |
| `z-raised` | 10 | elements docked inside content (the review action bar below md, fixed above the tab bar) |
| `z-header` | 30 | top bar, bottom tab bar |
| `z-popover` | 40 | menus, tooltips |
| `z-overlay` | 50 | scrim |
| `z-modal` | 60 | dialog, sheet (native top layer anyway) |
| `z-toast` | 70 | toasts |
| `z-skip` | 80 | skip link |

## 6. Motion

| Token | Value |
|---|---|
| `--dur-1` | 120ms (press, colour) |
| `--dur-2` | 200ms (hover lift, small enter) |
| `--dur-3` | 320ms (sheet, dialog, toast) |
| `--dur-4` | 480ms (page-level stagger) |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` (enter) |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` (exit; exits run at 0.75× the enter duration) |
| `--ease-spring` | `linear(0, 0.35 12%, 0.72 24%, 0.94 36%, 1.03 48%, 1.02 62%, 1)` (gentle overshoot, sheets and toasts only) |

Rules:

- **Transform and opacity only.** Never animate `width`, `height`, `top` or `margin`; that is the CLS guard.
- **Press feedback.** Buttons get `active:scale-[0.97]` over `--dur-1`. Interactive cards lift with `translate-y-[-1px]` and `--shadow-2` on hover, but only under `@media (hover: hover)`.
- **Enter.** Fade and 8px rise over `--dur-2` with `--ease-out`. Lists stagger 30ms per item, capped at 6 items.
- **Interruptible.** Use CSS transitions, not keyframes, for anything a user can reverse mid-way: menus, sheets, disclosures.
- **Reduced motion.** `@media (prefers-reduced-motion: reduce)` removes transforms and keeps opacity cross-fades of 120ms or less. The global kill switch in `globals.css` stays.
- **Haptics.** `navigator.vibrate?.(10)` on accept and reject, only on touch input (`pointer: coarse`). It is wrapped in a helper that is a no-op elsewhere.

## 7. Iconography

All icons are on a 24×24 grid with a 2px live area, a 1.75 stroke, round caps and joins, and `currentColor`. They live in `src/components/ui/icons.tsx` and are always `aria-hidden` next to real text. An icon-only button carries an `aria-label`, and also a `Tooltip` showing that label.

Sizes:

| Context | Size |
|---|---|
| Inline | 1.125em |
| Buttons | 20px |
| Tab bar | 24px |

## 8. Components (inventory and states)

Every interactive component has these states:

- **default**;
- **hover**, under `@media (hover:hover)`;
- **focus-visible**: a 2px ring in `focus` with a 2px offset in the page colour, via `outline` plus `outline-offset`, never `box-shadow` alone, because forced colours need it;
- **active** (pressed);
- **disabled**, which shows why nearby when it isn't obvious;
- **loading**, where it applies: `aria-busy`, it stays focusable, and a spinner replaces the leading icon so the width is unchanged.

Minimum target size is 44×44px for primary controls on touch, through `min-h-11`. Compact desktop controls may be 32px and must keep a 44px hit area on `pointer: coarse`.

| Component | File | Notes |
|---|---|---|
| Button: `primary`, `secondary`, `ghost`, `danger`, `link`; sizes `sm` (32px), `md` (44px), `lg` (48px) | `ui/primitives.tsx` | One primary per view region. Labels lead with the verb ("Export PDF", "Add your key"). |
| IconButton | `ui/primitives.tsx` | Square, needs `label`, gets a tooltip. |
| Field, Label, Input, Textarea, Select, Checkbox, RadioCardGroup | `ui/primitives.tsx` | The label is always visible, and a placeholder is never the label. Helper text goes below the label. Inline validation runs on blur, then on change once invalid. Errors have an icon and say how to fix it. Inputs set `inputMode`, `autoComplete` and `spellCheck` correctly. |
| Badge (status) and Chip (removable or selectable) | `ui/primitives.tsx` | Icon + text. A removable chip has an × IconButton with the label "Remove X". |
| Card: `flat`, `raised`, `interactive` | `ui/primitives.tsx` | `interactive` is a whole-card link with a single anchor, stretched with `::after`, keeping a nested-button-safe pattern. |
| Notice: `info`, `ok`, `warn`, `danger` | `ui/primitives.tsx` | Inline, persistent messages. |
| Skeleton, LoadingBlock, Spinner | `ui/primitives.tsx` | Skeletons match the final layout's box sizes (CLS). |
| EmptyState | `ui/feedback.tsx` | Icon tile, title, one sentence, one primary action. |
| ErrorState / ErrorBlock | `ui/feedback.tsx` | What happened, what to do, and a retry action. |
| Toast + `useToast()` + `<Toaster>` | `ui/feedback.tsx` | `role=status` in a polite live region (assertive only for errors). Auto-dismiss after 5s; pauses on hover and focus; optional single action ("Undo"); bottom-centre on mobile above the tab bar, bottom-right on desktop; max 3, newest on top. |
| Dialog | `ui/overlay.tsx` | Native `<dialog>` + `showModal()`. Title is `aria-labelledby`. Focus goes to the first field or the safest action, and returns to the trigger on close. Esc and the scrim close it unless `dismissible={false}`. |
| Sheet | `ui/overlay.tsx` | The same dialog, docked to the bottom on mobile (with a drag-handle affordance and swipe-down to close, with a threshold) and to the right on desktop. |
| Popover / Menu | `ui/overlay.tsx` | A button with `aria-expanded` and `aria-controls`. Arrow keys move between items (role `menu` only when every item is an action; otherwise a plain disclosure list). Esc and outside click close it and return focus. |
| Tooltip | `ui/overlay.tsx` | Shows on hover (after a 400ms intent delay) and on focus. Esc hides it. Linked by `aria-describedby`. Never holds essential content. |
| Tabs | `ui/navigation.tsx` | `tablist` with roving tabindex and arrow keys. Panels are `tabpanel`. Deep-linkable through `?tab=` when used for page sections. |
| SegmentedControl | `ui/navigation.tsx` | A radio group styled as segments, for 2 to 4 mutually exclusive views. |
| Stepper | `ui/navigation.tsx` | An ordered list. Each step is done, current (`aria-current="step"`) or upcoming, with an icon and text state, plus a progress fraction ("2 of 3 done") for the goal-gradient effect. |
| Breadcrumbs / BackLink | `ui/navigation.tsx` | `nav aria-label="Breadcrumb"`, with the last item `aria-current="page"`. |
| PageHeader | `ui/layout.tsx` | Overline, h1 (focus target), description (≤60ch) and an actions slot aligned to the end. |
| Section | `ui/layout.tsx` | h2, optional description and actions. |
| Stat | `ui/layout.tsx` | Label (overline), value (tabular, serif 3xl) and optional delta text. |
| Avatar | `ui/layout.tsx` | Initials fallback from the email local part, with a deterministic hue from a fixed 6-step palette that keeps AA. `alt` and an accessible name come from the email. |
| Kbd | `ui/layout.tsx` | For keyboard hints. |
| Meter / Progress | `ui/layout.tsx` | `role=meter` or `progressbar` with a value label in text. |

**Not built** (no surface yet; ADR 0020): command palette, data tables, pagination or infinite scroll, combobox or typeahead, drag and drop. The model picker on the key screen uses a native `select`. Revisit with the tracker.

## 9. App shell and navigation

- **Desktop (768px and wider).**
  - A sticky top bar, 64px high, with `bg-surface/80` blur and a hairline bottom border:
    - wordmark (serif, links to `/app`);
    - the five destinations as text links, with the current one marked by `aria-current="page"`, ink colour, weight 600 and a 2px brand underline bar;
    - on the right, an AI status chip (provider · model, or a "No AI key" warn chip linking to `/app/key`) and an Avatar button that opens the account menu: the email (truncated with a title), "Signed in with …", the AI in use, and Sign out.
  - Main content sits in the page container.
- **Mobile (below 768px).**
  - A compact top bar (56px) with the wordmark and the Avatar account button.
  - A fixed bottom tab bar (64px plus the safe area) with the five destinations, each an icon above a short label: Home, Resume, Tailor, AI key, Privacy. The active tab gets a brand pill behind the icon and `aria-current`.
  - `<main>` pads its bottom by the tab bar height.
- **Wayfinding.**
  - Every app page opens with a PageHeader whose overline names the section.
  - Detail pages (`/app/tailor/[id]`) show a breadcrumb: Home › Tailor › {job title}.
  - Browser back always works, because all state that matters lives in the URL (tailoring id, the review filter `?filter=`).
- **Keyboard.**
  - The skip link comes first.
  - `g` then `h`, `r`, `t`, `k` or `p` jumps to a destination. This is only active when focus is not in a text field. It is listed in the account menu under "Keyboard shortcuts". No `aria-keyshortcuts`, because ARIA cannot express a key sequence.
  - On the review screen, `j`/`k` move between suggestions and `a`/`r` accept or reject the focused card. These keys work only while focus is inside the suggestion list. Accept stays disabled on blocked cards, exactly as the button is.
  - All character-key shortcuts can be turned off in the account menu (WCAG 2.1.4). The switch is held in memory only.

## 9a. As built (deviations from the plan above)

- **Two `<nav aria-label="Main">` elements.** The header's `backdrop-filter` makes it the containing block for fixed children, so the tab bar cannot live inside it. `display:none` keeps exactly one nav in the accessibility tree at each width.
- **Resume save bar in normal flow.** A sticky bar hid tall auto-growing textareas when they had focus. The progress meter at the top is the goal-gradient anchor.
- **Review action bar in normal flow at md and above.** As a sticky bar it covered card buttons at some scroll positions (axe target-size). Below md it stays docked above the tab bar, and the toasts rise above it through `--toast-offset`.
- **Decided suggestion cards keep their full layout.** Only the action row swaps to the status badge and Undo. A collapse moved the cards below it more than 500ms after the click, which is a layout shift of 0.09.
- **Native checkboxes and radios are 24px** (`size-6`), the suite's minimum target.
- **Account menu name** is "Account menu, {initials}", so the visible initials are part of the accessible name (axe label-content-name-mismatch).
- **Toasts and focus.** A toast can briefly overlap a focused control near the bottom of the screen. It is non-modal, leaves on its own after 5s and pauses while hovered or focused. The e2e focus walk waits for toasts to expire before checking for obscured focus. This is a recorded trade-off.
- **No global "Confirm all" on resume.** The per-section confirm-all buttons keep their skip logic and announcements.
- **Built but not yet used by any screen:** `Tabs`, `Sheet`, `Breadcrumbs` (used on review only), `Kbd` (shortcut hints). They are kept for the tracker (ADR 0007).
- **Privacy screen has no `PageHeader`.** The locked `PrivacyNotice` renders the page's h1.
- **Fonts.** The fontsource latin subsets carry no `cv11`/`ss03` and no ₹ glyph, so ₹ renders in the system fallback.

## 10. Copy rules

- Sentence case everywhere. Buttons start with a verb and name the object ("Upload resume", not "Submit").
- Front-load: the object or outcome comes first ("4 suggestions · 3 need your facts", not "There are 4 suggestions of which…").
- Errors say what happened and what to do, with no blame and no codes.
- A label is not a placeholder. A placeholder shows an example format only ("e.g. Finance Analyst").
- Voice: plain, warm and exact. Indian English spelling (colour, licence). Rupees as ₹ with Indian digit grouping (₹12,00,000) through `Intl.NumberFormat('en-IN')`.
- Never promise outcomes ("get hired"). Never invent social proof.

## 11. Accessibility contract

- Semantic landmarks: `header`, `nav` (labelled), `main#main`, `footer`.
- One h1 per page, the focus target after navigation.
- Logical tab order equals the visual order. No positive `tabindex`.
- Live regions: toasts (polite), form errors (`role=alert` on submit summary), loading (`aria-busy`).
- RTL readiness: use logical properties only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`). Directional icons (chevrons) flip with `rtl:-scale-x-100`.
- Text expansion: no fixed widths on text containers. Buttons wrap rather than clip. Allow for 30% expansion.
- Zoom: works at 200% and 400% (reflow at 320 CSS px), and with a 200% browser font size. No fixed heights on text containers.

## 12. Quality harness

`npm run test:quality` (`tests/e2e/quality.mjs`) runs against `next build && next start` on the mock provider. It checks:

- **CLS:** a `layout-shift` observer on every screen state. Measured on a cold cache and a warm cache, under 4× CPU throttling and a slow-4G network profile, at 360 and 1280. Budget: below 0.02 per screen.
- **Reflow:**
  - viewport 320×640: `scrollWidth ≤ clientWidth`;
  - 1280 wide with `html{font-size:200%}`: no clipped text, which means no element with `overflow:hidden` whose `scrollHeight > clientHeight` holds text.
- **Focus:** a Tab walk through every screen. Each focused element must be visible (its rect is not covered by the sticky header or tab bar, checked with `elementFromPoint`) and must have a non-none outline. Repeated in dark and under `forcedColors: 'active'`.
- **Visual regression:** a fixed clock (`page.clock`), animations disabled, fonts awaited (`document.fonts.ready`), with screenshots per screen × {360 light, 1280 light, 1280 dark}. Compared to `tests/e2e/baselines/` with a per-pixel threshold and a 0.1% changed-pixel budget. Run with `UPDATE_BASELINES=1` to rewrite the baselines; that is an explicit review act.
