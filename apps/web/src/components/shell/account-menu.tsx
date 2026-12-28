"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { clearLlmKey } from "@/lib/client/llm-key";
import { cn } from "@/components/ui/cn";
import { AlertIcon, ChevronDownIcon, KeyboardIcon } from "@/components/ui/icons";
import { Avatar, Kbd } from "@/components/ui/layout";
import { Menu, menuItemClass } from "@/components/ui/overlay";
import { Checkbox } from "@/components/ui/primitives";
import { setShortcutsEnabled, useShortcutsEnabled } from "@/components/ui/shortcuts-setting";
import { initialsFromEmail } from "@/components/ui/ui-logic.mjs";
import { en } from "@/i18n/en";
import { NAV_ITEMS } from "./nav";

const h = en.header;

/**
 * The account menu behind the avatar button: who is signed in, the AI in use,
 * the keyboard shortcuts and Sign out.
 *
 * `signOut` is the server-rendered sign-out form. It stays mounted while the
 * menu is closed (the panel is visibility:hidden, so nothing in it is tabbable
 * or announced), so its submit always runs, and the wrapper below forgets the AI
 * key before the form's action does.
 */
export function AccountMenu({ email, aiInUse, signOut }: { email: string; aiInUse: string | null; signOut: ReactNode }) {
  const shortcutsOn = useShortcutsEnabled();
  return (
    <Menu
      align="end"
      trigger={(props) => (
        <button
          {...props}
          // The visible initials are part of the name (WCAG 2.5.3, label in name).
          aria-label={h.accountMenuName(initialsFromEmail(email))}
          title={email}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-(--dur-1) hover:bg-surface-2"
        >
          <Avatar email={email} size="md" />
        </button>
      )}
    >
      <div className="flex w-72 max-w-full flex-col">
        <div className="flex items-center gap-3 px-3 py-3">
          <Avatar email={email} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">{en.app.signedInAs}</p>
            <p className="truncate text-sm font-medium text-ink" title={email}>
              {email}
            </p>
          </div>
        </div>

        <div className="border-t border-line px-3 py-3">
          <p className="text-xs text-muted">{h.aiLabel}</p>
          {aiInUse ? (
            <p className="tabular truncate text-sm font-medium text-ink" title={aiInUse}>
              {aiInUse}
            </p>
          ) : (
            <p className="flex items-center gap-1 text-sm font-medium text-warn">
              <AlertIcon className="shrink-0" />
              {h.noKey}
            </p>
          )}
        </div>
        {aiInUse ? null : (
          <div className="px-1 pb-1">
            <Link href="/app/key" className={cn(menuItemClass, "text-brand")}>
              {h.addKey}
            </Link>
          </div>
        )}

        <details className="group border-t border-line p-1">
          {/* A summary, not a button: the Menu closes when any button inside it is pressed. */}
          <summary
            tabIndex={0}
            className={cn(menuItemClass, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}
          >
            <KeyboardIcon className="size-5 shrink-0 text-muted" aria-hidden="true" />
            <span className="flex-1">{h.shortcuts}</span>
            <ChevronDownIcon
              className="size-4 shrink-0 text-muted transition-transform duration-(--dur-2) ease-(--ease-out) group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="px-3 pt-1 pb-2">
            {/* A native checkbox, not a button: pressing a button closes the Menu. */}
            <Checkbox
              id="shortcuts-toggle"
              checked={shortcutsOn}
              onChange={(e) => setShortcutsEnabled(e.target.checked)}
              describedBy="shortcuts-toggle-hint"
              label={<span className="text-sm font-medium text-ink">{h.shortcutsToggle}</span>}
            />
            <p id="shortcuts-toggle-hint" className="mb-2 text-xs text-muted">
              {h.shortcutsToggleHint}
            </p>
            <p className="text-xs text-muted">{h.shortcutsHint}</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm">
              {NAV_ITEMS.map((item) => (
                <div key={item.href} className="contents">
                  <dt className="flex gap-1">
                    <Kbd>g</Kbd>
                    <Kbd>{item.key}</Kbd>
                  </dt>
                  <dd className="text-ink">{h.shortcutGo(item.label)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>

        <div className="border-t border-line p-1">
          {/* The sign-out form's submit bubbles up to here: forget the key first. */}
          <div onSubmit={() => clearLlmKey()}>{signOut}</div>
        </div>
      </div>
    </Menu>
  );
}
