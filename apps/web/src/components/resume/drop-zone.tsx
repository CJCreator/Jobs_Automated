"use client";

import { useState, type RefObject } from "react";
import { cn } from "@/components/ui/cn";
import { FileTextIcon, UploadIcon } from "@/components/ui/icons";
import { Field } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.app.resume;

/**
 * The resume file picker. A real, visible file input (one tab stop, works with
 * the keyboard and screen readers) inside a zone that also takes a dropped
 * file. A drop feeds the same `onFile` the input does, so the upload code path
 * is unchanged.
 */
export function DropZone({
  inputRef,
  file,
  error,
  disabled,
  onFile,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  file: File | null;
  error: string | null;
  disabled: boolean;
  onFile: (file: File | null) => void;
}) {
  const [over, setOver] = useState(false);

  return (
    <Field id="resume-file" label={t.fileLabel} hint={t.uploadHelp} error={error}>
      {(f) => (
        <div
          onDragOver={(e) => {
            // Always prevent the default, or the browser opens the dropped PDF and leaves the page.
            e.preventDefault();
            e.dataTransfer.dropEffect = disabled ? "none" : "copy";
            if (!disabled) setOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (disabled) return;
            const dropped = e.dataTransfer.files;
            if (!dropped.length) return;
            // Show the dropped file in the input too, so both agree.
            try {
              if (inputRef.current) inputRef.current.files = dropped;
            } catch {
              /* Some browsers refuse to set files; the state below is what upload reads. */
            }
            onFile(dropped[0] ?? null);
          }}
          className={cn(
            "flex flex-col items-center gap-4 rounded-lg border-2 border-dashed p-6 text-center transition-colors duration-(--dur-2) ease-(--ease-out)",
            over ? "border-brand bg-brand-soft" : f.invalid ? "border-danger bg-surface" : "border-line-strong bg-surface-2",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "flex size-12 items-center justify-center rounded-md border border-line bg-surface [&>svg]:size-6",
              over ? "text-brand" : "text-muted",
            )}
          >
            <UploadIcon />
          </span>
          <p className="font-medium text-ink" aria-hidden="true">
            {over ? t.dropActive : t.dropHint}
          </p>
          <input
            ref={inputRef}
            id={f.id}
            type="file"
            accept="application/pdf,.pdf"
            aria-describedby={f.describedBy}
            aria-invalid={f.invalid || undefined}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
            className="block w-full max-w-sm min-h-11 cursor-pointer rounded-md border border-line-strong bg-surface p-1 text-sm text-muted file:me-3 file:min-h-8 file:cursor-pointer file:rounded-sm file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:font-semibold file:text-brand disabled:cursor-not-allowed"
          />
          {file ? (
            <p className="tabular flex max-w-full items-center gap-2 text-sm font-medium text-ink">
              <FileTextIcon className="shrink-0 text-muted" aria-hidden="true" />
              <span className="min-w-0 break-words">{t.fileChosen(file.name, Math.max(1, Math.round(file.size / 1024)))}</span>
            </p>
          ) : null}
        </div>
      )}
    </Field>
  );
}
