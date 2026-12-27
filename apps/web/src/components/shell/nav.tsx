"use client";

// The five app destinations, shown two ways:
// - DesktopNav: text links in the sticky top bar (768px and wider);
// - MobileTabBar: a fixed bottom tab bar with icons (below 768px).
// Both are <nav aria-label="Main">, but each is display:none at the other's
// widths, so only one is ever in the accessibility tree. The tab bar is
// rendered outside the header on purpose: the header's backdrop-filter would
// make it the containing block for a fixed child, and the tab order on a phone
// should run top bar, page, tab bar.

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { cn } from "@/components/ui/cn";
import { FileTextIcon, HomeIcon, KeyIcon, ShieldIcon, SparkleIcon } from "@/components/ui/icons";
import { en } from "@/i18n/en";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  /** Second key of the "g" sequence. */
  key: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const n = en.app.nav;

export const NAV_ITEMS: NavItem[] = [
  { href: "/app", label: n.home, short: n.short.home, key: "h", Icon: HomeIcon },
  { href: "/app/resume", label: n.resume, short: n.short.resume, key: "r", Icon: FileTextIcon },
  { href: "/app/tailor", label: n.tailor, short: n.short.tailor, key: "t", Icon: SparkleIcon },
  { href: "/app/key", label: n.key, short: n.short.key, key: "k", Icon: KeyIcon },
  { href: "/app/privacy", label: n.privacy, short: n.short.privacy, key: "p", Icon: ShieldIcon },
];

export function isCurrent(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Text links for the top bar. Current = aria-current + ink + weight 600 + a 2px brand bar. */
export function DesktopNav({ className }: { className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={en.common.mainNav} className={cn("hidden md:block", className)}>
      <ul className="flex flex-wrap items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const current = isCurrent(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                aria-keyshortcuts={`g ${item.key}`}
                className={cn(
                  "relative inline-flex min-h-11 items-center rounded-md px-3 text-sm transition-colors duration-(--dur-1) ease-(--ease-out)",
                  "after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:transition-opacity after:duration-(--dur-2)",
                  "forced-colors:after:bg-[CanvasText]",
                  current
                    ? "font-semibold text-ink after:bg-brand after:opacity-100"
                    : "font-medium text-muted after:opacity-0 hover:bg-surface-2 hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Bottom tab bar for phones. Each link's accessible name is the full label
 * ("Resume and facts"); the visible short label ("Resume") starts it, so
 * label-in-name holds and the names match the desktop links.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label={en.common.mainNav}
      className="glass fixed inset-x-0 bottom-0 z-header border-t border-line pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid min-h-16 max-w-read grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const current = isCurrent(pathname, item.href);
          const { Icon } = item;
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                aria-label={item.label}
                className={cn(
                  "group flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-md text-xs focus-visible:-outline-offset-2",
                  current ? "font-semibold text-ink" : "font-medium text-muted",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-(--dur-2) ease-(--ease-out) [&>svg]:size-6",
                    current
                      ? "bg-brand-soft text-brand forced-colors:border forced-colors:border-[CanvasText]"
                      : "group-hover:bg-surface-2",
                  )}
                >
                  <Icon />
                </span>
                <span aria-hidden="true" className="max-w-full px-1 text-center">
                  {item.short}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
