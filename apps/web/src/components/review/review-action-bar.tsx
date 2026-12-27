"use client";

// The review screen's action bar: progress toward "all reviewed" and the Export
// PDF button with its gate reason. Sticky under the top bar at md and up; below
// md it is docked above the tab bar as one compact row (ReviewView reserves room
// for it at the bottom, and the cards' controls carry a scroll margin so focus is
// never hidden under it). While docked it raises --toast-offset by its own
// height, so toasts sit above it rather than over Export.

import { useEffect, useRef, type RefObject } from "react";
import { DownloadIcon } from "@/components/ui/icons";
import { Meter } from "@/components/ui/layout";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/components/ui/cn";
import { en } from "@/i18n/en";

const t = en.app.review;

/** Keeps toasts clear of the bar while it is docked (position: fixed, below md). */
function useToastClearance(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      if (getComputedStyle(el).position === "fixed") {
        const h = Math.ceil(el.getBoundingClientRect().height);
        root.style.setProperty("--toast-offset", `calc(var(--tabbar-h) + ${h}px + 16px)`);
      } else {
        root.style.removeProperty("--toast-offset");
      }
    };
    update();
    // The bar's height changes when the gate reason appears or text wraps; its
    // position changes when the viewport crosses md.
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty("--toast-offset");
    };
  }, [ref]);
}

export function ReviewActionBar({
  reviewed,
  total,
  exportReason,
  exporting,
  onExport,
}: {
  reviewed: number;
  total: number;
  exportReason: string | null;
  exporting: boolean;
  onExport: () => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  useToastClearance(barRef);
  const progressText = total > 0 && reviewed === total ? `${t.allReviewed} · ${t.progress(reviewed, total)}` : t.progress(reviewed, total);
  return (
    <div
      ref={barRef}
      data-review-bar=""
      className={cn(
        "z-raised border-line bg-surface shadow-2",
        // Mobile: docked above the tab bar, full width, one compact row.
        "fixed inset-x-0 bottom-(--tabbar-h) border-t px-4 py-2",
        // md and up: sticky under the header, inside the page column.
        "md:sticky md:inset-x-auto md:top-(--header-h) md:bottom-auto md:rounded-lg md:border md:px-6 md:py-4",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 md:gap-x-6 md:gap-y-2">
        {/* Goal gradient: how far through the list the user is. A full meter at md and
            up; on phones just the words, to keep the docked bar short. */}
        {total > 0 ? (
          <Meter
            className="hidden min-w-0 flex-1 basis-40 md:flex"
            value={reviewed}
            max={total}
            label={t.progressLabel}
            valueText={progressText}
            progress
          />
        ) : null}
        {/* basis-0: the words never push Export onto a second row. */}
        {total > 0 ? (
          <p className="tabular min-w-0 flex-1 basis-0 text-sm font-medium text-ink md:hidden">{progressText}</p>
        ) : (
          <span className="flex-1" />
        )}
        {exportReason ? (
          // Phones: a small line under the progress and the button. md and up: beside the button.
          // Only the visual order changes; the paragraph is not focusable.
          <p
            id="export-reason"
            className="order-last basis-full text-xs font-medium text-pretty text-warn md:order-none md:max-w-[60ch] md:basis-auto md:text-end md:text-sm"
          >
            {exportReason}
          </p>
        ) : null}
        <Button
          id="export-pdf"
          className="shrink-0"
          onClick={onExport}
          disabled={Boolean(exportReason)}
          loading={exporting}
          aria-describedby={exportReason ? "export-reason" : "export-note"}
        >
          <DownloadIcon />
          {exporting ? t.exporting : t.export}
        </Button>
      </div>
    </div>
  );
}
