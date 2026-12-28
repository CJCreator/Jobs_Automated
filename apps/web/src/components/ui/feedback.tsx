"use client";

// Feedback: EmptyState, ErrorState, and toasts (<Toaster> + useToast()).

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { cn } from "./cn";
import { Button, buttonClass } from "./primitives";
import { toastReducer, type ToastItem, type ToastTone } from "./ui-logic.mjs";

/* ---------- Icons (24 grid, 1.75 stroke) ---------- */

const toneIconPath: Record<ToastTone, ReactNode> = {
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  ok: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.5 2.5L16 9.5" /></>,
  warn: <><path d="M12 4 2.8 19.5h18.4L12 4Z" /><path d="M12 10v4M12 17h.01" /></>,
  danger: <><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>,
};

function Svg({ children, size = 20, className }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("shrink-0", className)}>
      {children}
    </svg>
  );
}

const toneText: Record<ToastTone, string> = { info: "text-brand", ok: "text-ok", warn: "text-warn", danger: "text-danger" };

/* ---------- EmptyState ---------- */

export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel = 2,
  className,
}: {
  /** Heading level for the title: 3 when the empty state sits inside a Section. */
  headingLevel?: 2 | 3;
  /** An aria-hidden icon for the tile; defaults to an empty-tray glyph. */
  icon?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  /** One primary action. */
  action?: ReactNode;
  className?: string;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <div className={cn("flex flex-col items-center gap-4 rounded-lg border border-dashed border-line px-6 py-12 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-md border border-line bg-surface-2 text-muted">
        {icon ?? <Svg size={24}><path d="M3 13h5l1.5 3h5L16 13h5" /><path d="M5.5 6h13L21 13v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5l2.5-7Z" /></Svg>}
      </span>
      <div className="flex max-w-[60ch] flex-col gap-2">
        <Heading className="font-serif text-xl font-semibold text-balance text-ink">{title}</Heading>
        <p className="text-pretty text-muted">{description}</p>
      </div>
      {action && <div className="mt-2 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

/* ---------- ErrorState ---------- */

export function ErrorState({
  title,
  description,
  hint,
  retryLabel = "Try again",
  onRetry,
  action,
  className,
}: {
  /** What happened, front-loaded ("Couldn't load your resume"). */
  title: ReactNode;
  /** More detail on what happened, if any. No codes, no blame. */
  description?: ReactNode;
  /** What to do next. */
  hint?: ReactNode;
  retryLabel?: string;
  onRetry?: () => void;
  /** Another recovery action (e.g. a link back), shown after retry. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div role="alert" className={cn("flex flex-col gap-4 rounded-lg border border-danger bg-danger-soft p-6", className)}>
      <div className="flex gap-3">
        <Svg size={24} className="text-danger">{toneIconPath.danger}</Svg>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-semibold text-ink">{title}</p>
          {description && <p className="max-w-[60ch] text-pretty text-ink">{description}</p>}
          {hint && <p className="max-w-[60ch] text-pretty text-muted">{hint}</p>}
        </div>
      </div>
      {(onRetry || action) && (
        <div className="flex flex-wrap gap-3 ps-9">
          {onRetry && <Button variant="secondary" onClick={onRetry}>{retryLabel}</Button>}
          {action}
        </div>
      )}
    </div>
  );
}

/* ---------- Toasts ---------- */

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** One action, e.g. Undo. The toast closes after it runs. */
  action?: { label: string; onClick: () => void };
  /** Milliseconds before auto-dismiss; default 5000. Infinity keeps it until dismissed. */
  duration?: number;
}

interface ToastApi {
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
}

// Without a <Toaster>, useToast() is a safe no-op rather than a crash.
const ToastContext = createContext<ToastApi>({ toast: () => "", dismiss: () => {} });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

const EXIT_MS = 320; // >= var(--dur-3) * 0.75, plus slack for the exit transition
let toastSeq = 0;

export function Toaster({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(toastReducer, []);
  const [announce, setAnnounce] = useState<{ polite?: ToastItem; assertive?: ToastItem }>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: string) => {
    dispatch({ type: "leave", id });
    if (timers.current.has(id)) return;
    timers.current.set(id, setTimeout(() => {
      timers.current.delete(id);
      dispatch({ type: "remove", id });
      // Drop its announcement too, so stale text does not linger in the reading order.
      setAnnounce((a) => ({
        polite: a.polite?.id === id ? undefined : a.polite,
        assertive: a.assertive?.id === id ? undefined : a.assertive,
      }));
    }, EXIT_MS));
  }, []);

  const toast = useCallback((o: ToastOptions) => {
    const item: ToastItem = {
      id: `toast-${++toastSeq}`,
      title: o.title,
      description: o.description,
      tone: o.tone ?? "info",
      action: o.action,
      duration: o.duration ?? 5000,
      leaving: false,
    };
    dispatch({ type: "add", toast: item });
    setAnnounce((a) => (item.tone === "danger" ? { ...a, assertive: item } : { ...a, polite: item }));
    return item.id;
  }, []);

  // An action (Undo) belongs to the screen that offered it: leaving the page closes
  // those toasts, so an Undo can never act on a page the user has left.
  const pathname = usePathname();
  const toastsRef = useRef(toasts);
  useEffect(() => {
    toastsRef.current = toasts;
  }, [toasts]);
  useEffect(() => {
    for (const t of toastsRef.current) if (t.action && !t.leaving) dismiss(t.id);
  }, [pathname, dismiss]);

  // Toasts pushed out by the cap are marked leaving by the reducer; remove them after the exit.
  useEffect(() => {
    for (const t of toasts) if (t.leaving && !timers.current.has(t.id)) dismiss(t.id);
  }, [toasts, dismiss]);

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach(clearTimeout);
  }, []);

  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);
  const text = (t?: ToastItem) => t && <p key={t.id}>{t.description ? `${t.title}. ${t.description}` : t.title}</p>;

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* Permanent live regions: announcements are swapped in, which screen readers pick up reliably. */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{text(announce.polite)}</div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">{text(announce.assertive)}</div>
      <section
        aria-label="Notifications"
        // --toast-offset (globals.css) clears the tab bar; a screen with its own docked
        // bar (the review action bar) raises it while that bar is shown.
        className="pointer-events-none fixed inset-x-0 bottom-(--toast-offset) z-toast flex flex-col items-center gap-2 px-4 md:inset-x-auto md:end-6 md:bottom-6 md:items-end md:px-0"
      >
        {toasts.map((t) => <ToastCard key={t.id} toast={t} onDismiss={dismiss} />)}
      </section>
    </ToastContext.Provider>
  );
}

function ToastCard({ toast: t, onDismiss }: { toast: ToastItem; onDismiss: (id: string) => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remaining = useRef(t.duration);

  // Auto-dismiss, paused while hovered or while focus is inside.
  useEffect(() => {
    if (paused || t.leaving || !Number.isFinite(remaining.current)) return;
    const started = Date.now();
    const timer = setTimeout(() => onDismiss(t.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, t.leaving, t.id, onDismiss]);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
      inert={t.leaving || undefined}
      className={cn(
        "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border border-line bg-surface-3 p-4 shadow-3",
        "transition-[opacity,translate] motion-reduce:transition-opacity",
        "starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0",
        t.leaving
          ? "translate-y-2 opacity-0 duration-[calc(var(--dur-3)*0.75)] ease-[var(--ease-in)] motion-reduce:translate-y-0"
          : "translate-y-0 opacity-100 duration-[var(--dur-3)] ease-[var(--ease-spring)]",
      )}
    >
      <Svg className={cn("mt-0.5", toneText[t.tone])}>{toneIconPath[t.tone]}</Svg>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-semibold text-ink">{t.title}</p>
        {t.description && <p className="text-pretty text-sm text-muted">{t.description}</p>}
        {t.action && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => { t.action?.onClick(); onDismiss(t.id); }}
              className={buttonClass("secondary", "sm", "pointer-coarse:min-h-11")}
            >
              {t.action.label}
            </button>
          </div>
        )}
      </div>
      <button
        type="button"
        aria-label={`Dismiss notification: ${t.title}`}
        onClick={() => onDismiss(t.id)}
        className="-me-2 -mt-2 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-[var(--dur-1)] hover:bg-surface-2 hover:text-ink pointer-coarse:size-11"
      >
        <Svg size={18}><path d="M6 6l12 12M18 6 6 18" /></Svg>
      </button>
    </div>
  );
}
