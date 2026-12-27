// Page structure: PageHeader, Section, Stat, Avatar, Kbd, Meter.
// Server-safe (no hooks), so server components can use them directly.

import type { ReactNode } from "react";
import { cn } from "./cn";
import { AVATAR_PALETTE, avatarTone, initialsFromEmail } from "./ui-logic.mjs";

/* ---------- PageHeader ---------- */

export function PageHeader({
  overline,
  title,
  titleId,
  description,
  actions,
  breadcrumbs,
  className,
}: {
  overline?: ReactNode;
  title: ReactNode;
  titleId?: string;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-4", className)}>
      {breadcrumbs}
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 flex-1 basis-80">
          {overline && <p className="text-overline text-muted">{overline}</p>}
          {/* tabIndex -1: the focus target after client-side navigation. */}
          <h1
            id={titleId}
            tabIndex={-1}
            className={cn("font-serif text-3xl font-semibold text-balance text-ink", overline ? "mt-2" : undefined)}
          >
            {title}
          </h1>
          {description && <p className="mt-3 max-w-[60ch] text-pretty text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </header>
  );
}

/* ---------- Section ---------- */

export function Section({
  title,
  id,
  description,
  actions,
  children,
  className,
}: {
  title: ReactNode;
  id?: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("flex flex-col gap-6", className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id={headingId} className="font-serif text-2xl font-semibold text-balance text-ink">
            {title}
          </h2>
          {description && <p className="mt-2 max-w-[60ch] text-pretty text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/* ---------- Stat ---------- */

export function Stat({ label, value, hint, className }: { label: ReactNode; value: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-overline text-muted">{label}</p>
      <p className="tabular font-serif text-3xl font-semibold text-ink">{value}</p>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** Responsive grid of Stats. */
export function StatGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-6", className)}>{children}</div>;
}

/* ---------- Avatar ---------- */

const avatarSizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
} as const;

/**
 * Initials avatar. Decorative by default (next to the visible email); pass
 * `label` when it stands alone and needs an accessible name.
 */
export function Avatar({
  email,
  size = "md",
  label,
  className,
}: {
  email: string;
  size?: keyof typeof avatarSizes;
  label?: string;
  className?: string;
}) {
  const tone = AVATAR_PALETTE[avatarTone(email)];
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
      className={cn(
        // Border keeps the circle visible under forced colours.
        "inline-flex shrink-0 select-none items-center justify-center rounded-full border border-line font-semibold tracking-wide",
        avatarSizes[size],
        className,
      )}
    >
      {initialsFromEmail(email)}
    </span>
  );
}

/* ---------- Kbd ---------- */

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex min-w-6 items-center justify-center rounded-xs border border-line-strong bg-surface-2 px-1.5 font-sans text-xs font-medium text-ink",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/* ---------- Meter ---------- */

export function Meter({
  value,
  max = 100,
  label,
  valueText,
  progress = false,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  /** Human wording of the value, shown and announced ("7 of 10 keywords"). */
  valueText: string;
  /** Use progressbar semantics (task completion) instead of meter (a measurement). */
  progress?: boolean;
  className?: string;
}) {
  const clamped = Math.min(Math.max(value, 0), max);
  const ratio = max > 0 ? clamped / max : 0;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular text-muted">{valueText}</span>
      </div>
      <div
        role={progress ? "progressbar" : "meter"}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        aria-valuetext={valueText}
        className="h-2 overflow-hidden rounded-full border border-line bg-surface-2"
      >
        {/* scaleX, not width: transform-only motion. */}
        <div
          className="h-full origin-left rounded-full bg-brand forced-colors:bg-[Highlight] forced-colors:forced-color-adjust-none transition-transform duration-[var(--dur-3)] ease-[var(--ease-out)] rtl:origin-right"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  );
}
