import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewSkeleton } from "@/components/review/review-skeleton";
import { ReviewView } from "@/components/review-view";

export const metadata: Metadata = { title: "Review suggestions" };

export default async function TailoringPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // ReviewView reads ?filter= with useSearchParams, which needs a Suspense boundary.
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <ReviewView id={id} />
    </Suspense>
  );
}
