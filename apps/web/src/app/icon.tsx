import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/brand-mark";

// The browser-tab icon: the same mark as the manifest icons (app/icons/[size]).
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<BrandMark px={size.width} />, size);
}
