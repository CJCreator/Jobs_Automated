import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { en } from "@/i18n/en";
import "./globals.css";

// Self-hosted from node_modules, so the CSP's font-src 'self' holds and the build needs no network.
const sans = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-sans",
  weight: "100 900",
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["system-ui", "sans-serif"],
});
const serif = localFont({
  src: "../../node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-opsz-normal.woff2",
  variable: "--font-serif",
  weight: "200 900",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "serif"],
});

// The public origin of this deployment, so share images and icons get absolute URLs.
// A malformed AUTH_URL falls back rather than crashing every page.
function metadataBase(): URL {
  try {
    return new URL(new URL(process.env.AUTH_URL || "http://localhost:3100").origin);
  } catch {
    return new URL("http://localhost:3100");
  }
}

// Read per request (every page is dynamic), so the host's AUTH_URL decides, not the build's.
export function generateMetadata(): Metadata {
  return {
    metadataBase: metadataBase(),
    title: { default: "Rolewright", template: "%s | Rolewright" },
    description: "Tailor your resume to each job. Every change is checked against facts you confirmed.",
    appleWebApp: { title: "Rolewright" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  viewportFit: "cover",
  // sRGB forms of the light and dark --bg tokens (tests/design-tokens.test.mjs keeps them in step).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf9f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0e14" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page is rendered per request: the script nonce in the Content-Security-Policy
  // (src/proxy.ts) is new each time and cannot be baked into a prebuilt page.
  await connection();
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <a href="#main" className="skip-link">
          {en.common.skipToMain}
        </a>
        {children}
      </body>
    </html>
  );
}
