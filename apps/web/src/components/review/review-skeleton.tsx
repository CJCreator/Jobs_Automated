// Loading placeholder for the review screen. Server-safe (no hooks), so the
// route's loading.tsx and ReviewView's own loading branch share it. Box sizes
// follow the loaded layout (breadcrumb, header, four stats, bar, three cards)
// so nothing jumps when the data lands.

import { Skeleton } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

function CardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 shadow-1 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-7 w-44 rounded-full" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-3/4" />
      </div>
      <Skeleton className="h-4 w-64" />
      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <Skeleton className="h-11 w-24" />
        <Skeleton className="h-11 w-24" />
        <Skeleton className="h-11 w-20" />
      </div>
    </div>
  );
}

export function ReviewSkeleton({ withHeading = true }: { withHeading?: boolean }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-8">
      {withHeading ? <h1 className="sr-only">{en.app.review.pageTitle}</h1> : null}
      <span className="sr-only">{en.app.review.loadingTitle}</span>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-5 w-48" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-5 w-40" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-6 rounded-lg border border-line bg-surface p-4 shadow-1 sm:grid-cols-4 sm:p-6">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-9 w-10" />
          </div>
        ))}
      </div>
      <Skeleton className="h-20 w-full rounded-lg" />
      <div className="flex flex-col gap-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}
