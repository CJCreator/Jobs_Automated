// The app mark for generated icons (app/icons/[size], app/icon, app/apple-icon):
// an "R" and the line under it (the mark an added word gets in a diff). The image
// renderer has no CSS variables, so these are sRGB forms of the brand tokens.
export const BRAND = "#343996";
export const BRAND_INK = "#ffffff";

/** The mark at `px` square. Both parts sit well inside the centre, so a maskable crop keeps them. */
export function BrandMark({ px }: { px: number }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND,
        color: BRAND_INK,
      }}
    >
      <div style={{ display: "flex", fontSize: px * 0.52, lineHeight: 1, fontWeight: 700 }}>R</div>
      <div style={{ display: "flex", width: px * 0.32, height: Math.max(1, px * 0.04), marginTop: px * 0.05, background: BRAND_INK }} />
    </div>
  );
}
