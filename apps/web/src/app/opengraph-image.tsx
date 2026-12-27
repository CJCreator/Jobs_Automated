import { ImageResponse } from "next/og";
import { en } from "@/i18n/en";

export const alt = `${en.product}: ${en.landing.headline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The image renderer has no CSS variables, so these are the sRGB forms of the light
// --bg, --ink, --muted and --line tokens, and the brand colour of the app icon.
const BG = "#fbf9f5";
const INK = "#191a23";
const MUTED = "#565762";
const LINE = "#e3dfd7";
const BRAND = "#343996";

// The renderer's built-in font: it cannot read the app's woff2 files.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: BG,
          color: INK,
          borderTop: `16px solid ${BRAND}`,
        }}
      >
        <div style={{ display: "flex", fontSize: 40, color: BRAND }}>{en.product}</div>
        <div style={{ display: "flex", fontSize: 76, lineHeight: 1.15, maxWidth: 960 }}>{en.landing.headline}</div>
        <div style={{ display: "flex", borderTop: `2px solid ${LINE}`, paddingTop: 32, fontSize: 30, color: MUTED }}>
          {en.landing.overline}
        </div>
      </div>
    ),
    size,
  );
}
