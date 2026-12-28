import type { Metadata } from "next";
import { TailorForm } from "@/components/tailor-form";
import { cn } from "@/components/ui/cn";
import { PageHeader } from "@/components/ui/layout";
import { en } from "@/i18n/en";

export const metadata: Metadata = { title: "Tailor a resume" };

const t = en.app.tailor;

/**
 * The two steps of the core loop, shown compactly: this page is step 1, the
 * review screen is step 2. A horizontal list rather than the vertical Stepper,
 * which suits long checklists better than a two-step flow.
 */
function TailorSteps() {
  const steps = [
    { label: t.stepDetails, current: true },
    { label: t.stepReview, current: false },
  ];
  return (
    <div>
      <p className="sr-only">{t.stepOf(1, steps.length)}</p>
      <ol aria-label={t.stepsLabel} className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        {steps.map((step, i) => (
          <li key={step.label} aria-current={step.current ? "step" : undefined} className="flex items-center gap-3">
            {i > 0 ? <span aria-hidden="true" className="h-px w-8 bg-line-strong" /> : null}
            <span
              aria-hidden="true"
              className={cn(
                "tabular flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold",
                step.current ? "border-brand bg-brand text-brand-ink" : "border-line-strong bg-surface text-muted",
              )}
            >
              {i + 1}
            </span>
            <span className={step.current ? "font-semibold text-ink" : "font-medium text-muted"}>{step.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function TailorPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader overline={t.overline} title={t.title} description={t.intro} />
      <TailorSteps />
      <TailorForm />
    </div>
  );
}
