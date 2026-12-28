import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/brand-mark";

// The home-screen icon on iOS: the same mark as the manifest icons (app/icons/[size]).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<BrandMark px={size.width} />, size);
}
