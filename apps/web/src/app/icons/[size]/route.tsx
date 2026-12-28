import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/brand-mark";

// Only these two sizes exist. Matched as whole strings, so "192abc" is a 404.
const SIZES = new Set(["192", "512"]);

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const px = Number(size);

  return new ImageResponse(<BrandMark px={px} />, {
    width: px,
    height: px,
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
