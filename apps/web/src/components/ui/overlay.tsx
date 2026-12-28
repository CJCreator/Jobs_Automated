"use client";

// Overlays: Dialog and Sheet (native <dialog> + showModal), Menu (disclosure
// popover) and Tooltip.

import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type SyntheticEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import Link from "next/link";
import { cn } from "./cn";
import { rovingIndex, shouldDismissSwipe } from "./ui-logic.mjs";

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

const closeButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-[var(--dur-1)] hover:bg-surface-2 hover:text-ink";

/* ---------- Modal plumbing shared by Dialog and Sheet ---------- */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** When false, Esc and scrim clicks do nothing; the content must offer a way out. */
  dismissible?: boolean;
  /** Focus this on open instead of the first focusable element (e.g. the safest action). */
  initialFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useModal({ open, onClose, dismissible = true, initialFocusRef }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const pressedOnScrim = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      el.showModal();
      initialFocusRef?.current?.focus();
      // Lock page scroll; the reserved gutter avoids a layout shift when the scrollbar goes.
      const root = document.documentElement;
      const prev = { overflow: root.style.overflow, gutter: root.style.scrollbarGutter };
      const hasScrollbar = window.innerWidth > root.clientWidth;
      root.style.overflow = "hidden";
      if (hasScrollbar) root.style.scrollbarGutter = "stable";
      return () => {
        root.style.overflow = prev.overflow;
        root.style.scrollbarGutter = prev.gutter;
        if (el.open) el.close();
        const target = returnTo.current;
        returnTo.current = null;
        if (target?.isConnected) target.focus();
      };
    }
  }, [open, initialFocusRef]);

  const handlers = {
    // Esc fires "cancel"; we own the open state, so never let the browser close it.
    onCancel: (e: SyntheticEvent<HTMLDialogElement>) => {
      e.preventDefault();
      if (dismissible) onClose();
    },
    // Some browsers close on a repeated Esc without "cancel"; block that too.
    onKeyDown: (e: ReactKeyboardEvent<HTMLDialogElement>) => {
      if (e.key === "Escape" && !dismissible) e.preventDefault();
    },
    // Closed by other means (e.g. a form with method="dialog"): resync.
    // The open check skips the stale "close" a StrictMode remount queues.
    onClose: (e: SyntheticEvent<HTMLDialogElement>) => {
      if (open && !e.currentTarget.open) onClose();
    },
    // A scrim click is a press and release on the <dialog> itself, outside the panel.
    onPointerDown: (e: ReactPointerEvent<HTMLDialogElement>) => {
      pressedOnScrim.current = e.target === e.currentTarget;
    },
    onClick: (e: ReactMouseEvent<HTMLDialogElement>) => {
      if (dismissible && pressedOnScrim.current && e.target === e.currentTarget) onClose();
      pressedOnScrim.current = false;
    },
  };
  return { ref, handlers };
}

function ModalBody({
  titleId,
  descId,
  title,
  description,
  children,
  footer,
  dismissible,
  onClose,
  headerExtra,
  headerProps,
}: Pick<ModalProps, "title" | "description" | "children" | "footer" | "dismissible" | "onClose"> & {
  titleId: string;
  descId: string;
  headerExtra?: ReactNode;
  headerProps?: HTMLAttributes<HTMLDivElement>;
}) {
  // Safe-area padding sits here, not on the <dialog>, so a tap on it is not a scrim click.
  return (
    <div className="flex h-full max-h-[inherit] min-h-0 flex-col pb-[env(safe-area-inset-bottom)] md:pb-0">
      <div {...headerProps} className={cn("flex flex-col px-4 pt-4 sm:px-6 sm:pt-6", headerProps?.className)}>
        {headerExtra}
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-serif text-xl font-semibold text-balance text-ink">{title}</h2>
            {description && <p id={descId} className="mt-2 max-w-[60ch] text-pretty text-muted">{description}</p>}
          </div>
          {dismissible && (
            <button type="button" aria-label="Close" onClick={onClose} className={cn(closeButton, "-me-2 -mt-2")}>
              <CloseIcon />
            </button>
          )}
        </div>
      </div>
      {children && <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">{children}</div>}
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-4 py-4 sm:px-6">{footer}</div>
      )}
      {!children && !footer && <div className="pb-4 sm:pb-6" />}
    </div>
  );
}

// Enter: fade + rise on open (@starting-style). Exit: reversed at 0.75x with
// ease-in; transition-discrete keeps the top layer until the exit ends.
const modalMotion = cn(
  "opacity-0 open:opacity-100 starting:open:opacity-0",
  "transition-[opacity,transform,overlay,display] transition-discrete",
  "duration-[calc(var(--dur-3)*0.75)] ease-[var(--ease-in)] open:duration-[var(--dur-3)]",
  "backdrop:bg-scrim backdrop:opacity-0 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
  "backdrop:transition-[opacity,overlay,display] backdrop:transition-discrete backdrop:duration-[var(--dur-3)]",
);

/* ---------- Dialog ---------- */

export function Dialog(props: ModalProps) {
  const { open, onClose, title, description, children, footer, dismissible = true, className } = props;
  const { ref, handlers } = useModal(props);
  const titleId = useId();
  const descId = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      {...handlers}
      className={cn(
        "z-modal m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-xl border border-line bg-surface-3 p-0 text-ink shadow-3",
        modalMotion,
        "open:ease-[var(--ease-out)] motion-safe:[transform:translateY(8px)] motion-safe:open:[transform:none] motion-safe:starting:open:[transform:translateY(8px)]",
        className,
      )}
    >
      <ModalBody {...{ titleId, descId, title, description, children, footer, dismissible, onClose }} />
    </dialog>
  );
}

/* ---------- Sheet ---------- */

export function Sheet(props: ModalProps) {
  const { open, onClose, title, description, children, footer, dismissible = true, className } = props;
  const { ref, handlers } = useModal(props);
  const titleId = useId();
  const descId = useId();
  const drag = useRef<{ y0: number; y: number; t: number; v: number } | null>(null);

  const swipeable = () =>
    dismissible && !window.matchMedia("(min-width: 768px)").matches;
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const swipe = {
    onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!swipeable() || e.button !== 0) return;
      if ((e.target as HTMLElement).closest(FOCUSABLE)) return; // let the close button work
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0 };
    },
    onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      const el = ref.current;
      if (!d || !el) return;
      const dt = Math.max(1, e.timeStamp - d.t);
      d.v = (e.clientY - d.y) / dt;
      d.y = e.clientY;
      d.t = e.timeStamp;
      if (!reduced()) {
        el.style.transition = "none";
        el.style.transform = `translateY(${Math.max(0, d.y - d.y0)}px)`;
      }
    },
    onPointerUp: () => {
      const d = drag.current;
      const el = ref.current;
      drag.current = null;
      if (!d || !el) return;
      el.style.transition = "";
      el.style.transform = "";
      if (shouldDismissSwipe(d.y - d.y0, d.v)) onClose();
    },
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      {...handlers}
      className={cn(
        "z-modal overflow-hidden border border-line bg-surface-3 p-0 text-ink shadow-3",
        // Mobile: docked to the bottom. 768px and up: docked to the inline end, full height.
        "mx-0 mt-auto mb-0 max-h-[90dvh] w-full max-w-full rounded-t-xl border-b-0",
        "md:ms-auto md:me-0 md:my-0 md:h-dvh md:max-h-dvh md:max-w-md md:rounded-none md:rounded-s-xl md:border-y-0 md:border-e-0",
        modalMotion,
        "open:ease-[var(--ease-spring)]",
        "[--sheet-from:translateY(100%)] md:[--sheet-from:translateX(100%)] md:rtl:[--sheet-from:translateX(-100%)]",
        "motion-safe:[transform:var(--sheet-from)] motion-safe:open:[transform:none] motion-safe:starting:open:[transform:var(--sheet-from)]",
        className,
      )}
    >
      <ModalBody
        {...{ titleId, descId, title, description, children, footer, dismissible, onClose }}
        headerProps={{ ...swipe, onPointerCancel: swipe.onPointerUp, className: "touch-none md:touch-auto" }}
        headerExtra={
          <div aria-hidden="true" className="-mt-2 mb-2 flex h-6 items-center justify-center md:hidden">
            <span className="h-1 w-10 rounded-full bg-line-strong" />
          </div>
        }
      />
    </dialog>
  );
}

/* ---------- Menu (disclosure popover) ---------- */

export type MenuItem =
  | { label: ReactNode; href: string; danger?: boolean }
  | { label: ReactNode; onSelect: () => void; danger?: boolean; disabled?: boolean }
  | { content: ReactNode };

export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  type: "button";
  "aria-expanded": boolean;
  "aria-controls": string;
  onClick: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
}

/** Class for links and buttons placed in a Menu as children. Inner radius = panel 14px - p-1 4px. */
export const menuItemClass =
  "flex min-h-10 w-full items-center gap-2 rounded-md px-3 text-start text-sm font-medium text-ink transition-colors duration-[var(--dur-1)] hover:bg-surface-2 focus-visible:bg-surface-2 disabled:cursor-not-allowed disabled:text-muted pointer-coarse:min-h-11";

export function Menu({
  label,
  buttonProps,
  trigger,
  items,
  children,
  align = "end",
  className,
}: {
  /** Trigger text (or content) when `trigger` is not given. */
  label?: ReactNode;
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement>;
  /** Render your own trigger; spread the props onto a <button>. */
  trigger?: (props: MenuTriggerProps) => ReactNode;
  items?: MenuItem[];
  children?: ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Skips controls inside a closed <details> (only its summary can take focus).
  const focusables = () =>
    Array.from(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((el) => {
      const closed = el.closest("details:not([open])");
      return !closed || (el.parentElement === closed && el.tagName === "SUMMARY");
    });
  const focusItem = (which: "first" | "last") => {
    const list = focusables();
    // Wait a frame: the panel becomes visible (and focusable) on this render.
    requestAnimationFrame(() => (which === "first" ? list[0] : list.at(-1))?.focus());
  };

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Outside press closes; focus returns to the trigger only if it was inside the menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      close(!!rootRef.current?.contains(document.activeElement));
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  const triggerProps: MenuTriggerProps = {
    ref: triggerRef,
    type: "button",
    "aria-expanded": open,
    "aria-controls": panelId,
    onClick: (e) => {
      const next = !open;
      setOpen(next);
      if (next && e.detail === 0) focusItem("first"); // keyboard activation
    },
    onKeyDown: (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true);
        focusItem(e.key === "ArrowDown" ? "first" : "last");
      }
    },
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && open) {
      e.preventDefault();
      close(true);
      return;
    }
    if (!panelRef.current?.contains(e.target as Node)) return;
    const list = focusables();
    const next = rovingIndex(list.indexOf(e.target as HTMLElement), e.key, list.length, { orientation: "vertical" });
    if (next === null) return;
    e.preventDefault();
    list[next]?.focus();
  };

  // Choosing a link or button inside the panel closes it.
  const onPanelClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a[href], button")) close(true);
  };

  return (
    <div
      ref={rootRef}
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      className={cn("relative inline-block", className)}
    >
      {trigger ? (
        trigger(triggerProps)
      ) : (
        <button {...buttonProps} {...triggerProps}>{label}</button>
      )}
      <div
        ref={panelRef}
        id={panelId}
        onClick={onPanelClick}
        className={cn(
          "absolute top-full z-popover mt-2 w-max min-w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-line bg-surface-3 p-1 shadow-3",
          // Never taller than the space under the header, so the last item (Sign out)
          // stays reachable by scrolling on a landscape phone or at 400% zoom.
          "max-h-[calc(100dvh-var(--header-h)-1rem)] overflow-y-auto overscroll-contain",
          align === "end" ? "end-0 origin-top-right rtl:origin-top-left" : "start-0 origin-top-left rtl:origin-top-right",
          // CSS transitions (not keyframes), so a quick re-toggle reverses smoothly.
          "transition-[opacity,scale,visibility] duration-[var(--dur-2)] ease-[var(--ease-out)]",
          open
            ? "visible opacity-100 motion-safe:scale-100"
            : "invisible opacity-0 duration-[calc(var(--dur-2)*0.75)] ease-[var(--ease-in)] motion-safe:scale-95",
        )}
      >
        {items ? (
          <ul className="flex flex-col">
            {items.map((item, i) => (
              <li key={i}>
                {"content" in item ? (
                  <div className="px-3 py-2 text-sm text-muted">{item.content}</div>
                ) : "href" in item ? (
                  <Link href={item.href} className={cn(menuItemClass, item.danger && "text-danger")}>{item.label}</Link>
                ) : (
                  <button type="button" disabled={item.disabled} onClick={item.onSelect}
                    className={cn(menuItemClass, item.danger && "text-danger")}>
                    {item.label}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

/* ---------- Tooltip ---------- */

const SHOW_DELAY_MS = 400;
const HIDE_DELAY_MS = 100; // time to cross the gap onto the tooltip

export function Tooltip({
  content,
  children,
  side = "top",
}: {
  content: ReactNode;
  /** One focusable element; it gets aria-describedby pointing at the tooltip. */
  children: ReactElement<{ "aria-describedby"?: string }>;
  side?: "top" | "bottom";
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const schedule = (next: boolean, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(next), ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  // Esc hides it without moving focus (WCAG 1.4.13); it also stops an enclosing dialog closing on the same press.
  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      clearTimeout(timer.current);
      setShown(false);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [shown]);

  if (!isValidElement(children)) return children;
  const describedBy = [children.props["aria-describedby"], id].filter(Boolean).join(" ");

  return (
    <span
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === "mouse" && schedule(true, SHOW_DELAY_MS)}
      onPointerLeave={() => schedule(false, HIDE_DELAY_MS)}
      onFocus={(e) => {
        if ((e.target as HTMLElement).matches(":focus-visible")) {
          clearTimeout(timer.current);
          setShown(true);
        }
      }}
      onBlur={() => {
        clearTimeout(timer.current);
        setShown(false);
      }}
    >
      {cloneElement(children, { "aria-describedby": describedBy })}
      <span
        role="tooltip"
        id={id}
        className={cn(
          "absolute start-1/2 z-popover w-max max-w-64 -translate-x-1/2 rounded-sm border border-transparent bg-ink px-2 py-1 text-xs font-medium text-surface shadow-2 rtl:translate-x-1/2",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
          "transition-opacity duration-[var(--dur-1)] ease-[var(--ease-out)]",
          shown ? "visible opacity-100" : "pointer-events-none invisible opacity-0",
        )}
      >
        {content}
      </span>
    </span>
  );
}
