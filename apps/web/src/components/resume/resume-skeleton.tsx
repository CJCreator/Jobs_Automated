// The resume screen while it loads: the progress card and four fact rows, at
// the sizes the real ones take, so nothing moves when the facts arrive (CLS).
// Server-safe: used by the route's loading.tsx and by ResumeView itself.

import { Skeleton } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

function RowSkeleton({ lines }: { lines: number }) {
  return (
    <div className="space-y-4 rounded-lg border border-s-4 border-line border-s-line bg-surface p-4 shadow-1 sm:p-6">
      <div className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className={lines > 1 ? "h-24 w-full" : "h-11 w-full"} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Skeleton className="h-6 w-32 rounded-full" />
        <Skeleton className="h-6 w-28" />
      </div>
    </div>
  );
}

export function ResumeSkeleton() {
  return (
    <div role="status" aria-busy="true" className="space-y-10 sm:space-y-12">
      <span className="sr-only">{en.common.loading}</span>
      {/* Progress card: label row, bar, then the next-step row (min-h-11). */}
      <div className="space-y-4 rounded-lg border border-line bg-surface p-4 shadow-1 sm:p-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
        <div className="flex min-h-11 items-center">
          <Skeleton className="h-5 w-2/3" />
        </div>
      </div>
      <div className="space-y-8">
        <Skeleton className="h-10 w-64 max-w-full" />
        <RowSkeleton lines={1} />
        <RowSkeleton lines={3} />
        <RowSkeleton lines={3} />
        <RowSkeleton lines={1} />
      </div>
    </div>
  );
}
