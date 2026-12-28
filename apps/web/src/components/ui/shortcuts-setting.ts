"use client";

// "Keyboard shortcuts on/off" (WCAG 2.1.4). Held in module memory for the visit
// only: on by default, and nothing is written to browser storage, so a reload
// turns shortcuts back on. Every useHotkeys call honours it.

import { useSyncExternalStore } from "react";

let enabled = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setShortcutsEnabled(next: boolean): void {
  if (next === enabled) return;
  enabled = next;
  for (const l of listeners) l();
}

export function useShortcutsEnabled(): boolean {
  return useSyncExternalStore(subscribe, () => enabled, () => true);
}
