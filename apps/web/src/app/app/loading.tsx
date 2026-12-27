import { HomeSkeleton } from "@/components/page-skeleton";

// Also the fallback for /app pages without their own loading.tsx; the shapes
// (header block, a card, a list) are generic enough for them.
export default function Loading() {
  return <HomeSkeleton />;
}
