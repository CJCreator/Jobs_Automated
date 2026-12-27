"use client";

// Keyboard shortcuts: single keys ("j") and two-key sequences ("g h", 1s
// window). Ignored while typing in a field or while Ctrl, Meta or Alt is held,
// so browser and screen-reader shortcuts keep working. Shift is allowed.

import { useEffect, useRef } from "react";
import { matchHotkey, type PendingKey } from "./ui-logic.mjs";

export type HotkeyMap = Record<string, (event: KeyboardEvent) => void>;

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']") !== null;
}

export function useHotkeys(map: HotkeyMap, { enabled = true }: { enabled?: boolean } = {}) {
  // Latest map in a ref, so callers can pass an inline object without
  // re-binding the listener every render.
  const mapRef = useRef(map);
  useEffect(() => {
    mapRef.current = map;
  });

  useEffect(() => {
    if (!enabled) return;
    let pending: PendingKey | null = null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      const bindings = Object.keys(mapRef.current);
      const step = matchHotkey(bindings, pending, e.key, performance.now());
      pending = step.pending;
      if (step.match) {
        e.preventDefault();
        mapRef.current[step.match]?.(e);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}

/** A short vibration on touch devices only; a no-op everywhere else. */
export function haptic(ms = 10): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (!window.matchMedia?.("(pointer: coarse)").matches) return;
  navigator.vibrate?.(ms);
}
