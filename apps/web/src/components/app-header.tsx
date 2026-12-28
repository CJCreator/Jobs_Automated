"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { bindLlmKeyOwner, useLlmKey } from "@/lib/client/llm-key";
import { providerLabel, useProviders } from "@/lib/client/providers";
import { en } from "@/i18n/en";
import { AlertIcon, SparkleIcon } from "@/components/ui/icons";
import { useHotkeys } from "@/components/ui/use-hotkeys";
import { AccountMenu } from "./shell/account-menu";
import { DesktopNav, NAV_ITEMS } from "./shell/nav";

const h = en.header;

/**
 * The sticky top bar: wordmark, the desktop links, the AI status chip and the
 * account menu. `children` is the server-rendered sign-out form; it ends up in
 * the account menu. The phone tab bar (MobileTabBar) is rendered by the layout.
 */
export function AppHeader({ email, children }: { email: string; children: ReactNode }) {
  const router = useRouter();
  const { llm } = useLlmKey();
  const { providers } = useProviders();

  // The AI key belongs to whoever is signed in; a different person gets none.
  useEffect(() => bindLlmKeyOwner(email), [email]);

  // "g" then a letter jumps to a destination (ignored while typing in a field).
  useHotkeys(Object.fromEntries(NAV_ITEMS.map((item) => [`g ${item.key}`, () => router.push(item.href)])));

  const aiInUse = llm ? `${providerLabel(llm.provider, providers)} · ${llm.model}` : null;

  return (
    <header className="glass sticky top-0 z-header border-b border-line">
      <div className="mx-auto flex min-h-(--header-h) w-full max-w-shell flex-wrap items-center gap-x-6 gap-y-2 px-4 sm:px-6 lg:px-8">
        <Link
          href="/app"
          className="inline-flex min-h-11 items-center rounded-md font-serif text-xl font-semibold text-ink"
        >
          {en.product}
        </Link>

        <DesktopNav className="min-w-0 flex-1" />

        <div className="ms-auto flex items-center gap-3">
          {aiInUse ? (
            <Link
              href="/app/key"
              title={aiInUse}
              className="hidden min-h-8 max-w-64 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors duration-(--dur-1) hover:text-ink lg:inline-flex pointer-coarse:min-h-11"
            >
              <SparkleIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
              <span className="truncate">
                <span className="sr-only">{h.aiInUse} </span>
                {aiInUse}
              </span>
            </Link>
          ) : (
            <Link
              href="/app/key"
              className="hidden min-h-8 items-center gap-1 rounded-full border border-warn bg-warn-soft px-3 text-sm font-semibold text-warn transition-colors duration-(--dur-1) hover:bg-surface lg:inline-flex pointer-coarse:min-h-11"
            >
              <AlertIcon className="shrink-0" aria-hidden="true" />
              {h.noKey}
            </Link>
          )}
          <AccountMenu email={email} aiInUse={aiInUse} signOut={children} />
        </div>
      </div>
    </header>
  );
}
