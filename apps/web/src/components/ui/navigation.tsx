"use client";

// Wayfinding: Tabs, SegmentedControl, Stepper, Breadcrumbs, BackLink.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./cn";
import { Meter } from "./layout";
import { rovingIndex, stepperProgress } from "./ui-logic.mjs";

const isRtl = (el: Element | null) => !!el && getComputedStyle(el).direction === "rtl";

/** Points to the inline end ("forward") or start ("back"); flips in RTL. */
function Chevron({ back = false, className }: { back?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("shrink-0 rtl:-scale-x-100", className)}>
      <path d={back ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
    </svg>
  );
}

/* ---------- Tabs ---------- */

export interface TabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

interface TabsProps {
  tabs: TabItem[];
  /** Accessible name of the tab list. */
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Sync the selected tab with this search param (e.g. "tab") via router.replace. */
  urlParam?: string;
  className?: string;
}

function TabsView({ tabs, label, value, onSelect, className }: {
  tabs: TabItem[]; label: string; value: string; onSelect: (id: string) => void; className?: string;
}) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, tabs.findIndex((t) => t.id === value));

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = rovingIndex(current, e.key, tabs.length, { rtl: isRtl(e.currentTarget) });
    if (next === null) return;
    e.preventDefault();
    refs.current[next]?.focus();
    onSelect(tabs[next].id); // automatic activation
  };

  return (
    <div className={className}>
      {/* Hairline on a non-scrolling wrapper; the scrolling tablist would clip it. */}
      <div className="border-b border-line">
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto">
        {tabs.map((t, i) => {
          const selected = i === current;
          return (
            <button
              key={t.id}
              ref={(el) => { refs.current[i] = el; }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-controls={`${base}-panel-${t.id}`}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelect(t.id)}
              className={cn(
                // Inset focus ring: the scrolling tablist would clip an outset one.
                "inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm transition-colors duration-[var(--dur-1)] focus-visible:-outline-offset-2",
                selected
                  ? "border-brand font-semibold text-ink forced-colors:border-[Highlight]"
                  : "border-transparent font-medium text-muted hover:text-ink forced-colors:border-[Canvas]",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      </div>
      {tabs.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`${base}-panel-${t.id}`} aria-labelledby={`${base}-tab-${t.id}`}
          tabIndex={0} hidden={i !== current} className="pt-6">
          {t.content}
        </div>
      ))}
    </div>
  );
}

function UrlTabs({ urlParam, fallback, onChange, ...view }: Omit<TabsProps, "value" | "defaultValue"> & { urlParam: string; fallback: string }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const fromUrl = params.get(urlParam);
  const valid = (id: string | null) => !!id && view.tabs.some((t) => t.id === id);
  // Optimistic choice until router.replace lands; dropped whenever the URL
  // changes (including back and forward), so the URL stays the source of truth.
  const [optimistic, setOptimistic] = useState<string | null>(null);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (seenUrl !== fromUrl) {
    setSeenUrl(fromUrl);
    setOptimistic(null);
  }
  const value = optimistic ?? (valid(fromUrl) ? fromUrl! : fallback);

  const onSelect = (id: string) => {
    setOptimistic(id);
    const next = new URLSearchParams(params.toString());
    next.set(urlParam, id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    onChange?.(id);
  };
  return <TabsView {...view} value={value} onSelect={onSelect} />;
}

export function Tabs({ tabs, value, defaultValue, onChange, urlParam, ...rest }: TabsProps) {
  const fallback = defaultValue ?? tabs[0]?.id ?? "";
  const [inner, setInner] = useState(fallback);
  if (urlParam) {
    // useSearchParams needs a Suspense boundary; contain it here so callers do not.
    return (
      <Suspense fallback={<TabsView {...rest} tabs={tabs} value={fallback} onSelect={() => {}} />}>
        <UrlTabs {...rest} tabs={tabs} urlParam={urlParam} fallback={fallback} onChange={onChange} />
      </Suspense>
    );
  }
  const current = value ?? inner;
  const onSelect = (id: string) => {
    if (value === undefined) setInner(id);
    onChange?.(id);
  };
  return <TabsView {...rest} tabs={tabs} value={current} onSelect={onSelect} />;
}

/* ---------- SegmentedControl ---------- */

export function SegmentedControl({
  legend,
  hideLegend = false,
  name,
  options,
  value,
  defaultValue,
  onChange,
  className,
}: {
  legend: string;
  hideLegend?: boolean;
  name: string;
  options: { value: string; label: ReactNode }[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  className?: string;
}) {
  const controlled = value !== undefined;
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className={cn(hideLegend ? "sr-only" : "mb-2 text-sm font-medium text-ink")}>{legend}</legend>
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-md border border-line bg-surface-2 p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              // Inner radius = rounded-md (10px) - p-1 (4px) = 6px (rounded-sm).
              "relative inline-flex min-h-11 cursor-pointer items-center justify-center rounded-sm border border-transparent px-4 text-sm font-medium text-muted",
              "transition-colors duration-[var(--dur-1)] hover:text-ink",
              "has-[:checked]:border-line has-[:checked]:bg-surface has-[:checked]:font-semibold has-[:checked]:text-ink has-[:checked]:shadow-1",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand",
              // Forced colours flatten backgrounds and borders: mark the choice with an underline.
              "forced-colors:has-[:checked]:underline",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              className="sr-only"
              {...(controlled ? { checked: value === o.value } : { defaultChecked: defaultValue === o.value })}
              onChange={(e) => e.target.checked && onChange?.(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ---------- Stepper ---------- */

export type StepStatus = "done" | "current" | "upcoming";

export interface StepItem {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  status: StepStatus;
  href?: string;
  action?: ReactNode;
}

const stepStateText: Record<StepStatus, string> = { done: "Done", current: "Current step", upcoming: "Not started" };

function StepMarker({ status }: { status: StepStatus }) {
  if (status === "done") {
    return (
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-brand bg-brand text-brand-ink">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.75}
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </span>
    );
  }
  return (
    <span className={cn(
      "flex size-8 shrink-0 items-center justify-center rounded-full border-2 bg-surface",
      status === "current" ? "border-brand" : "border-line-strong",
    )}>
      {status === "current" && <span className="size-2.5 rounded-full bg-brand forced-colors:bg-[CanvasText] forced-colors:forced-color-adjust-none" />}
    </span>
  );
}

export function Stepper({ steps, label = "Progress", className }: { steps: StepItem[]; label?: string; className?: string }) {
  const progress = stepperProgress(steps);
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <Meter value={progress.done} max={progress.total} label={label} valueText={progress.text} progress />
      <ol className="flex flex-col gap-4">
        {steps.map((s) => (
          <li key={s.id} aria-current={s.status === "current" ? "step" : undefined} className="flex gap-4">
            <StepMarker status={s.status} />
            <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
              <span className={cn("text-base", s.status === "current" ? "font-semibold text-ink" : "font-medium", s.status === "upcoming" ? "text-muted" : "text-ink")}>
                {s.href ? (
                  <Link href={s.href} className="text-brand underline-offset-4 hover:underline">{s.label}</Link>
                ) : (
                  s.label
                )}
                <span className="sr-only">{`, ${stepStateText[s.status]}`}</span>
              </span>
              {s.description && <p className="max-w-[60ch] text-pretty text-sm text-muted">{s.description}</p>}
              {s.action && <div className="mt-2 flex flex-wrap gap-3">{s.action}</div>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Breadcrumbs / BackLink ---------- */

const crumbLink =
  "inline-flex min-h-8 items-center rounded-xs text-muted underline-offset-4 hover:text-ink hover:underline pointer-coarse:min-h-11";

export function Breadcrumbs({ items, className }: { items: { label: string; href?: string }[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-2 text-sm">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${i}-${item.label}`} className={cn("flex items-center gap-2", last && "min-w-0 flex-1")}>
              {last || !item.href ? (
                <span aria-current={last ? "page" : undefined} title={item.label}
                  className={cn("min-w-0 truncate", last ? "font-medium text-ink" : "text-muted")}>
                  {item.label}
                </span>
              ) : (
                <Link href={item.href} className={crumbLink}>{item.label}</Link>
              )}
              {!last && <Chevron className="text-subtle" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function BackLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn(crumbLink, "gap-1 font-medium text-brand", className)}>
      <Chevron back />
      {children}
    </Link>
  );
}
