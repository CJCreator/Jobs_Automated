// Small UI primitives shared by every screen. No UI library.

import { Children, isValidElement } from "react";
import type {
  ButtonHTMLAttributes,
  ComponentPropsWithRef,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "./cn";
import { AlertIcon, BlockIcon, CheckIcon, InfoIcon, XIcon } from "./icons";

/* ---------- Button ---------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "link";
type ButtonSize = "sm" | "md" | "lg";

// `not-disabled:` rather than `enabled:`, because buttonClass also styles links.
const buttonBase =
  "relative inline-flex min-w-8 items-center justify-center gap-2 rounded-md border text-center font-semibold transition-[color,background-color,border-color,scale] ease-out [&>svg]:size-5 [&>svg]:shrink-0 motion-safe:not-disabled:active:scale-[0.97] disabled:cursor-not-allowed";
// Disabled uses its own pair (muted on surface-2, checked for AA) instead of opacity.
const disabledFill = "disabled:border-line disabled:bg-surface-2 disabled:text-muted disabled:shadow-none";
const buttonVariants: Record<ButtonVariant, string> = {
  primary: cn("border-transparent bg-brand text-brand-ink not-disabled:hover:bg-brand-hover", disabledFill),
  secondary: cn("border-line-strong bg-surface text-ink not-disabled:hover:bg-surface-2", disabledFill),
  ghost: "border-transparent bg-transparent text-brand not-disabled:hover:bg-brand-soft disabled:text-muted",
  danger: cn("border-transparent bg-danger text-danger-ink not-disabled:hover:brightness-90", disabledFill),
  link: "border-transparent text-brand underline underline-offset-4 not-disabled:hover:decoration-2 disabled:text-muted",
};
const buttonSizes: Record<ButtonSize, string> = {
  sm: "min-h-8 py-1 text-sm pointer-coarse:min-h-11",
  md: "min-h-11 py-2 text-base",
  lg: "min-h-12 py-3 text-base",
};
const buttonPadding: Record<ButtonSize, string> = { sm: "px-3", md: "px-4", lg: "px-6" };

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) {
  return cn(buttonBase, buttonVariants[variant], buttonSizes[size], variant === "link" ? "px-1" : buttonPadding[size], extra);
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /**
   * Work is in progress. Unlike `disabled`, the button stays focusable, so a
   * keyboard user who pressed it is not thrown to the top of the page when the
   * work ends.
   */
  loading?: boolean;
}

export function Button({ variant = "primary", size = "md", className, type = "button", loading, onClick, children, ...rest }: ButtonProps) {
  // A caller may already render its own leading <Spinner />. Otherwise one is
  // laid over the label, which stays in place (and in the accessible name), so
  // the width does not change.
  const overlay = Boolean(loading) && !Children.toArray(children).some((c) => isValidElement(c) && c.type === Spinner);
  return (
    <button
      type={type}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
      className={buttonClass(variant, size, cn(loading && "cursor-progress", className))}
      {...rest}
    >
      {overlay ? (
        <>
          <span className="inline-flex items-center gap-2 opacity-0 [&>svg]:size-5 [&>svg]:shrink-0">{children}</span>
          <span className="absolute inset-0 flex items-center justify-center">
            <Spinner />
          </span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** A square button holding only an icon; `label` is its accessible name. */
export function IconButton({
  label,
  children,
  variant = "ghost",
  size = "md",
  className,
  type = "button",
  ...rest
}: Omit<ComponentPropsWithRef<"button">, "aria-label"> & {
  label: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "size-8 pointer-coarse:size-11" : "size-11";
  return (
    <button type={type} aria-label={label} className={cn(buttonBase, buttonVariants[variant], box, "shrink-0", className)} {...rest}>
      {children}
    </button>
  );
}

/* ---------- Field, Label, Input, Textarea, Select ---------- */

export function Label({ htmlFor, children, className }: { htmlFor: string; children: ReactNode; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("block font-medium text-ink", className)}>
      {children}
    </label>
  );
}

interface FieldRenderProps {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
}

/** Label, hint and error text, wired to the control with ids. */
export function Field({
  id,
  label,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: (p: FieldRenderProps) => ReactNode;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {hint ? (
        <p id={hintId} className="max-w-[60ch] text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-sm font-medium text-danger">
          <BlockIcon className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

const controlClass =
  "block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-base text-ink transition-colors placeholder:text-subtle not-disabled:hover:border-muted aria-invalid:border-danger aria-invalid:not-disabled:hover:border-danger disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-2 disabled:text-muted";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlClass, "min-h-11", className)} {...rest} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlClass, "min-h-24 leading-relaxed", className)} {...rest} />;
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(controlClass, "min-h-11", className)} {...rest} />;
}

/* ---------- Checkbox ---------- */

export function Checkbox({
  id,
  label,
  className,
  describedBy,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
  id: string;
  label: ReactNode;
  describedBy?: string;
}) {
  return (
    <div className={cn("flex min-h-11 items-start gap-3", className)}>
      <input
        id={id}
        type="checkbox"
        aria-describedby={describedBy}
        className="mt-3 size-5 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed"
        {...rest}
      />
      <label htmlFor={id} className="min-w-0 cursor-pointer py-2.5 leading-normal">
        {label}
      </label>
    </div>
  );
}

/* ---------- RadioCardGroup ---------- */

export function RadioCardGroup<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  className,
}: {
  name: string;
  legend: ReactNode;
  options: readonly { value: T; label: ReactNode; description?: ReactNode }[];
  value: T | null | undefined;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="mb-2 font-medium text-ink">{legend}</legend>
      <div className="grid gap-2">
        {options.map((option) => {
          const id = `${name}-${option.value}`;
          return (
            <label
              key={option.value}
              data-radio-card=""
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-line-strong bg-surface p-4 transition-colors hover:bg-surface-2 has-checked:border-brand has-checked:bg-brand-soft has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-surface-2"
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
                aria-labelledby={`${id}-label`}
                aria-describedby={option.description ? `${id}-description` : undefined}
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-brand"
              />
              <span className="min-w-0">
                <span id={`${id}-label`} className="block font-medium text-ink">
                  {option.label}
                </span>
                {option.description ? (
                  <span id={`${id}-description`} className="block text-sm text-muted">
                    {option.description}
                  </span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ---------- Badge ---------- */

type Tone = "ok" | "warn" | "danger" | "neutral" | "brand";
const toneClass: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok border-ok",
  warn: "bg-warn-soft text-warn border-warn",
  danger: "bg-danger-soft text-danger border-danger",
  neutral: "bg-surface-2 text-muted border-line",
  brand: "bg-brand-soft text-brand border-brand",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  const icon = tone === "ok" ? <CheckIcon /> : tone === "warn" ? <AlertIcon /> : tone === "danger" ? <BlockIcon /> : null;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-sm font-semibold", toneClass[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

/** A tag that can be shown as selected, removed, or both. */
export function Chip({
  children,
  onRemove,
  removeLabel,
  selected,
  className,
}: {
  children: ReactNode;
  onRemove?: () => void;
  /** Name of the remove button. Needed when `children` is not plain text. */
  removeLabel?: string;
  selected?: boolean;
  className?: string;
}) {
  return (
    <span
      data-selected={selected || undefined}
      className={cn(
        "inline-flex min-h-8 items-center gap-1 rounded-full border py-0.5 text-sm font-medium",
        onRemove ? "ps-3 pe-0.5" : "px-3",
        selected ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-ink",
        className,
      )}
    >
      {selected ? <CheckIcon /> : null}
      <span className="min-w-0">{children}</span>
      {onRemove ? (
        <IconButton
          label={removeLabel ?? (typeof children === "string" ? `Remove ${children}` : "Remove")}
          size="sm"
          onClick={onRemove}
          className="rounded-full text-base!"
        >
          <XIcon />
        </IconButton>
      ) : null}
    </span>
  );
}

/* ---------- Card ---------- */

type CardVariant = "flat" | "raised" | "interactive";
const cardVariants: Record<CardVariant, string> = {
  flat: "",
  raised: "shadow-1",
  // For a card holding one link stretched over it with after:absolute after:inset-0.
  interactive:
    "relative shadow-1 transition-[box-shadow,translate] duration-(--dur-2) ease-out hover:shadow-2 motion-safe:hover:-translate-y-px",
};

export function Card({ variant = "raised", className, ...rest }: HTMLAttributes<HTMLDivElement> & { variant?: CardVariant }) {
  return <div className={cn("rounded-lg border border-line bg-surface p-4 sm:p-6", cardVariants[variant], className)} {...rest} />;
}

/* ---------- Notice ---------- */

type NoticeTone = "info" | "warn" | "danger" | "ok";
const noticeClass: Record<NoticeTone, string> = {
  info: "border-brand bg-brand-soft",
  warn: "border-warn bg-warn-soft",
  danger: "border-danger bg-danger-soft",
  ok: "border-ok bg-ok-soft",
};
const noticeIconClass: Record<NoticeTone, string> = {
  info: "text-brand",
  warn: "text-warn",
  danger: "text-danger",
  ok: "text-ok",
};

export function Notice({
  tone = "info",
  title,
  children,
  role,
  className,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  children?: ReactNode;
  role?: "status" | "alert";
  className?: string;
}) {
  const Icon = tone === "ok" ? CheckIcon : tone === "info" ? InfoIcon : tone === "warn" ? AlertIcon : BlockIcon;
  return (
    <div role={role} className={cn("flex gap-3 rounded-md border border-s-4 p-4", noticeClass[tone], className)}>
      <Icon className={cn("mt-1 shrink-0", noticeIconClass[tone])} />
      <div className="min-w-0 space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-ink">{children}</div> : null}
      </div>
    </div>
  );
}

/* ---------- Spinner, Skeleton ---------- */

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="1.1em" height="1.1em" aria-hidden="true" focusable="false" className={cn("spin", className)}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 00-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

/** Skeleton block with an accessible loading label for the whole region. */
export function LoadingBlock({ label, lines = 3 }: { label: string; lines?: number }) {
  return (
    <div role="status" aria-busy="true" className="space-y-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-5", i === lines - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}

export function ErrorBlock({ message, retryLabel, onRetry }: { message: string; retryLabel: string; onRetry: () => void }) {
  return (
    <Notice tone="danger" role="alert" title={message}>
      <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
        {retryLabel}
      </Button>
    </Notice>
  );
}

export function PageTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h1 id={id} tabIndex={-1} className="font-heading text-3xl font-semibold text-ink">
      {children}
    </h1>
  );
}
