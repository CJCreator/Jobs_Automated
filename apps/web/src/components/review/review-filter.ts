"use client";

// The review list's filter: a client-side view of the same suggestions, kept in
// ?filter= with router.replace so back, reload and deep links keep it.

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Suggestion } from "@/lib/client/types";

export const FILTERS = ["all", "pending", "blocked", "accepted"] as const;
export type ReviewFilter = (typeof FILTERS)[number];

const isFilter = (v: string | null): v is ReviewFilter => !!v && (FILTERS as readonly string[]).includes(v);

/** Same definitions as the summary counts, so a filter shows exactly its count. */
export function matchesFilter(s: Suggestion, filter: ReviewFilter): boolean {
  switch (filter) {
    case "pending":
      return s.decision === "pending";
    case "blocked":
      return s.decision !== "rejected" && s.check.verdict === "block";
    case "accepted":
      return s.decision === "accepted";
    default:
      return true;
  }
}

export function useReviewFilter(): [ReviewFilter, (next: ReviewFilter) => void] {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const fromUrl = params.get("filter");
  // Optimistic choice until router.replace lands; dropped whenever the URL
  // changes (back and forward included), so the URL stays the source of truth.
  const [optimistic, setOptimistic] = useState<ReviewFilter | null>(null);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (seenUrl !== fromUrl) {
    setSeenUrl(fromUrl);
    setOptimistic(null);
  }
  const value: ReviewFilter = optimistic ?? (isFilter(fromUrl) ? fromUrl : "all");

  const set = (next: ReviewFilter) => {
    setOptimistic(next);
    const q = new URLSearchParams(params.toString());
    if (next === "all") q.delete("filter");
    else q.set("filter", next);
    const qs = q.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return [value, set];
}
