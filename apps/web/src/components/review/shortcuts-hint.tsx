"use client";

// A small "Keyboard shortcuts" button whose tooltip lists the review keys.
// Hidden below md: there is no hardware keyboard to speak of, and a w-max
// tooltip near the inline edge could cause sideways scroll at 360px.

import { KeyboardIcon } from "@/components/ui/icons";
import { Kbd } from "@/components/ui/layout";
import { Tooltip } from "@/components/ui/overlay";
import { IconButton } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.app.review;

const rows: [string, string][] = [
  ["J", t.shortcutNext],
  ["K", t.shortcutPrev],
  ["A", t.shortcutAccept],
  ["R", t.shortcutReject],
];

export function ShortcutsHint() {
  return (
    <div className="hidden md:block">
      <Tooltip
        side="bottom"
        content={
          <span className="flex flex-col gap-1 py-1">
            {rows.map(([key, label]) => (
              <span key={key} className="flex items-center gap-2">
                <Kbd className="text-ink">{key}</Kbd>
                <span>{label}</span>
              </span>
            ))}
          </span>
        }
      >
        <IconButton label={t.shortcuts} variant="ghost" size="sm">
          <KeyboardIcon />
        </IconButton>
      </Tooltip>
    </div>
  );
}
