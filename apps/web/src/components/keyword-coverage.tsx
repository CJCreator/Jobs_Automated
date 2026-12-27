"use client";

import type { Coverage } from "@/lib/client/types";
import { Meter } from "@/components/ui/layout";
import { Chip } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.coverage;

/**
 * Keyword coverage, for information only. There is no control that adds a keyword.
 * The API returns counts and the missing keywords only (no matched list), so the
 * meter carries the matched share and the chips list what is missing.
 */
export function KeywordCoverage({ coverage }: { coverage: Coverage }) {
  if (coverage.after.total === 0) return null;
  const { before, after, missing, missingTotal } = coverage;
  const more = Math.max(0, missingTotal - missing.length);
  return (
    <section
      aria-labelledby="coverage-title"
      className="@container rounded-lg border border-line bg-surface p-4 shadow-1 sm:p-6"
      data-testid="keyword-coverage"
    >
      <div className="grid gap-6 @lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <h2 id="coverage-title" className="font-serif text-xl font-semibold text-balance text-ink">
            {t.title}
          </h2>
          <Meter value={after.covered} max={after.total} label={t.meterLabel} valueText={t.meterValue(after.covered, after.total)} />
          {/* The full sentence stays for screen readers and for the e2e text check. */}
          <p data-testid="coverage-line" className="text-sm text-muted">
            {t.line(before.covered, before.total, after.covered, after.total)}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          {missingTotal > 0 ? (
            <>
              <h3 className="text-overline text-muted">{t.missingToggle(missingTotal)}</h3>
              <ul className="flex flex-wrap gap-2">
                {missing.map((k) => (
                  <li key={k} className="min-w-0">
                    <Chip className="max-w-full wrap-anywhere">{k}</Chip>
                  </li>
                ))}
                {more > 0 ? (
                  <li className="inline-flex min-h-8 items-center px-1 text-sm text-muted tabular">{t.more(more)}</li>
                ) : null}
              </ul>
            </>
          ) : (
            <p className="text-sm text-muted">{t.allCovered}</p>
          )}
          <p className="max-w-[60ch] text-sm text-pretty text-muted">{t.note}</p>
        </div>
      </div>
    </section>
  );
}
