"use client";

// Building blocks of the fact editor: a section with its own progress and
// "Confirm all", one fact row, the confirm checkbox and the remove button.

import type { ReactNode } from "react";
import type { Source } from "@/lib/client/types";
import { cn } from "@/components/ui/cn";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";
import { Badge, Button, Checkbox } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.app.resume;

export function FactSection({
  id,
  title,
  description,
  progress,
  onConfirmAll,
  children,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  /** Confirmed and total facts in this section; hidden when there are none. */
  progress?: { confirmed: number; total: number };
  onConfirmAll?: () => void;
  children: ReactNode;
}) {
  const done = progress && progress.total > 0 && progress.confirmed === progress.total;
  return (
    <section aria-labelledby={`${id}-title`} className="@container space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line pb-3">
        <div className="min-w-0 flex-1 basis-56 space-y-1">
          <h2 id={`${id}-title`} tabIndex={-1} className="font-serif text-2xl font-semibold text-balance text-ink">
            {title}
          </h2>
          {progress && progress.total > 0 ? (
            <p className={cn("tabular flex items-center gap-1 text-sm font-medium", done ? "text-ok" : "text-muted")}>
              {done ? <CheckIcon /> : null}
              {t.progressShort(progress.confirmed, progress.total)}
            </p>
          ) : null}
          {description ? <p className="max-w-[60ch] text-pretty text-muted">{description}</p> : null}
        </div>
        {onConfirmAll ? (
          <Button variant="secondary" size="sm" onClick={onConfirmAll} aria-label={`${t.confirmAll}: ${title}`}>
            <CheckIcon />
            {t.confirmAll}
          </Button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/**
 * One editable fact. Its status is shown three ways: the start-edge bar, a
 * badge with an icon and a word, and the checkbox. The fields stay editable in
 * place; there is no separate edit mode to lose work in.
 */
export function FactItem({
  confirmed,
  label = true,
  source,
  heading,
  footer,
  children,
  className,
}: {
  confirmed: boolean;
  /** Show the Confirmed / Needs your check badge (skills leave it to the checkbox). */
  label?: boolean;
  source?: Source;
  heading?: ReactNode;
  /** The confirm checkbox and actions, laid out under the fields. */
  footer: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const notFound = source === "model";
  return (
    <div
      className={cn(
        "@container space-y-4 rounded-lg border border-s-4 border-line bg-surface p-4 shadow-1 sm:p-6",
        confirmed ? "border-s-ok" : notFound ? "border-s-danger" : "border-s-warn",
        className,
      )}
    >
      {heading || label || notFound ? (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          {heading ? <div className="min-w-0 flex-1 basis-48">{heading}</div> : null}
          {label || notFound ? (
            <div className={cn("flex flex-wrap gap-2", !heading && "ms-auto")}>
              {notFound ? <Badge tone="danger">{t.notInResume}</Badge> : null}
              {label ? <Badge tone={confirmed ? "ok" : "warn"}>{confirmed ? en.common.confirmed : t.needsCheck}</Badge> : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {notFound ? <p className="max-w-[60ch] text-sm text-muted">{t.notInResumeHint}</p> : null}
      {children}
      <div className="flex flex-col items-start gap-2 @md:flex-row @md:flex-wrap @md:items-center @md:justify-between">{footer}</div>
    </div>
  );
}

export function ConfirmBox({ id, checked, what, onChange }: { id: string; checked: boolean; what: string; onChange: (v: boolean) => void }) {
  return (
    <Checkbox
      id={id}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="font-medium"
      label={
        <>
          {en.common.confirmed}
          <span className="sr-only">{`: ${what}`}</span>
        </>
      }
    />
  );
}

/** A quiet remove action. `children` is the visible label plus any sr-only detail. */
export function RemoveButton({ id, onClick, children }: { id?: string; onClick: () => void; children: ReactNode }) {
  return (
    <Button id={id} variant="ghost" size="sm" onClick={onClick}>
      <CloseIcon />
      <span>{children}</span>
    </Button>
  );
}

export const snippet = (s: string) => (s.length > 60 ? `${s.slice(0, 57)}...` : s);
