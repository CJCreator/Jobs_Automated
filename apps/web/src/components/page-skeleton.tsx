// Loading placeholders. Each grey bar is an inline-block holding a no-break
// space inside a box with the real text's typography, so it is exactly one
// line box tall: the placeholder and the content it stands for take the same
// height (no layout shift when the content arrives).

import { cn } from "@/components/ui/cn";
import { Skeleton } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

/** One line of placeholder text. `type` carries the real text's font classes. */
function Line({ type, width, className }: { type: string; width: string; className?: string }) {
  return (
    <div aria-hidden="true" className={cn(type, className)}>
      <span className={cn("skeleton inline-block max-w-full align-top", width)}>{"\u00a0"}</span>
    </div>
  );
}

/** The PageHeader block: overline, h1 and a two-line description. */
function HeaderSkeleton() {
  return (
    <div className="flex flex-col">
      <Line type="text-overline" width="w-16" />
      <Line type="mt-2 font-serif text-3xl" width="w-64" />
      <div className="mt-3 max-w-[60ch]">
        <Line type="text-base" width="w-full" />
        <Line type="text-base" width="w-2/3" />
      </div>
    </div>
  );
}

/** Any app page: header block, then `lines` lines of text. */
export function PageSkeleton({ lines = 6 }: { lines?: number }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-8">
      <span className="sr-only">{en.common.loading}</span>
      <HeaderSkeleton />
      <div className="flex flex-col gap-3">
        {Array.from({ length: lines }, (_, i) => (
          <Line key={i} type="text-base" width={i === lines - 1 ? "w-2/3" : "w-full"} />
        ))}
      </div>
    </div>
  );
}

/** One row of the setup Stepper: marker, label, one-line description, small button. */
function StepRowSkeleton() {
  return (
    <div className="flex gap-4">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
        <Line type="text-base" width="w-48" />
        <Line type="text-sm" width="w-64" />
        <Skeleton className="mt-2 h-8 w-36 pointer-coarse:h-11" />
      </div>
    </div>
  );
}

/** A tailored-resume card: title, company, date, badges, delete button. */
export function TailoringCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4 shadow-1 sm:p-6">
      <Line type="font-serif text-lg" width="w-3/4" />
      <Line type="text-sm" width="w-1/2" />
      <Line type="text-sm" width="w-32" />
      <div className="mt-1 flex gap-2">
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-full" />
      </div>
      <Skeleton className="mt-2 h-8 w-20 pointer-coarse:h-11" />
    </div>
  );
}

/** The tailored-resume grid while it loads. */
export function TailoringListSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <div className="@container">
      <div className="grid gap-4 @lg:grid-cols-2">
        {Array.from({ length: cards }, (_, i) => (
          <TailoringCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

/** Home below its PageHeader: the setup card, then the tailored-resume list. */
export function HomeBodySkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-10 md:gap-12">
      <span className="sr-only">{en.common.loading}</span>
      <div className="flex flex-col gap-6 rounded-lg border border-line bg-surface p-4 shadow-1 sm:p-6">
        <Line type="font-serif text-2xl" width="w-40" />
        <div className="flex flex-col gap-2">
          <Line type="text-sm" width="w-32" />
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
        <div className="flex flex-col gap-4">
          <StepRowSkeleton />
          <StepRowSkeleton />
          <StepRowSkeleton />
        </div>
      </div>
      <div className="flex flex-col gap-6">
        <Line type="font-serif text-2xl" width="w-56" />
        <TailoringListSkeleton />
      </div>
    </div>
  );
}

/** The whole home screen while the route loads. */
export function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      {/* HomeBodySkeleton carries the one "Loading" status. */}
      <HeaderSkeleton />
      <HomeBodySkeleton />
    </div>
  );
}
