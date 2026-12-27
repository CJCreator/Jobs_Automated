"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { useToast } from "@/components/ui/feedback";
import { CheckIcon } from "@/components/ui/icons";
import { Button, buttonClass, Card, Notice, Skeleton } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.segment;

type Segment = "fresher" | "experienced" | "switcher";
const IDS: Segment[] = ["fresher", "experienced", "switcher"];
interface ProfileResponse {
  segment: Segment | null;
}

/** Same outer box as the loaded form, so nothing jumps when it arrives. */
function SegmentSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">{en.common.loading}</span>
      <Skeleton className="h-7 w-64 max-w-full" />
      <Skeleton className="h-5 w-full max-w-[60ch]" />
      <div className="grid gap-2 @xl:grid-cols-3">
        {IDS.map((id) => (
          <Skeleton key={id} className="h-24" />
        ))}
      </div>
    </div>
  );
}

export function SegmentCard() {
  const [saved, setSaved] = useState<Segment | null>(null);
  const [picked, setPicked] = useState<Segment | null>(null);
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const tipHeading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const focusAfter = useRef<"tip" | "radio" | null>(null);
  const [message, setMessage] = useState<{ tone: "danger" | "info" | "ok"; text: string } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const controller = new AbortController();
    api<ProfileResponse>("/api/profile", { signal: controller.signal })
      .then((d) => {
        setSaved(d.segment);
        setPicked(d.segment);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage({ tone: "info", text: t.loadFailed });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoaded(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const where = focusAfter.current;
    if (!where) return;
    if (where === "tip" && editing) return;
    if (where === "radio" && !editing) return;
    focusAfter.current = null;
    if (where === "tip") tipHeading.current?.focus();
    else {
      const f = form.current;
      (f?.querySelector<HTMLInputElement>("input[type=radio]:checked") ?? f?.querySelector<HTMLInputElement>("input[type=radio]"))?.focus();
    }
  }, [editing, saved]);

  const save = async (next: Segment | null) => {
    setBusy(true);
    setMessage(null);
    try {
      const d = await api<ProfileResponse>("/api/profile", { method: "PUT", json: { segment: next } });
      setSaved(d.segment);
      setPicked(d.segment);
      focusAfter.current = d.segment ? "tip" : null;
      setEditing(false);
      const text = d.segment ? t.saved : t.cleared;
      setMessage({ tone: "ok", text });
      // The toast's live region announces it; the inline copy stays for anyone who missed the toast.
      toast({ title: text, tone: "ok" });
    } catch (e) {
      setMessage({ tone: "danger", text: e instanceof ApiError ? e.message : t.failed });
    } finally {
      setBusy(false);
    }
  };

  const showTip = loaded && saved && !editing;

  return (
    <Card className="@container" aria-labelledby="segment-title" aria-busy={!loaded || undefined}>
      {!loaded ? (
        <SegmentSkeleton />
      ) : showTip ? (
        <div className="flex flex-col gap-4">
          <div>
            <h2
              id="segment-title"
              ref={tipHeading}
              tabIndex={-1}
              className="rounded-xs font-serif text-xl font-semibold text-balance text-ink"
            >
              {t.yours}: {t.options[saved].label}
            </h2>
            <p className="mt-2 max-w-[65ch] text-ink">{t.tips[saved]}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/app/resume" className={buttonClass("primary")}>
              {t.tipLink}
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                focusAfter.current = "radio";
                setEditing(true);
              }}
            >
              {t.change}
            </Button>
          </div>
        </div>
      ) : (
        <form
          ref={form}
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (picked) void save(picked);
          }}
        >
          <fieldset disabled={busy} className="min-w-0">
            <legend id="segment-title" className="font-serif text-xl font-semibold text-balance text-ink">
              {t.title}
            </legend>
            <p className="mt-2 max-w-[60ch] text-sm text-muted">{t.hint}</p>
            <div className="mt-4 grid gap-2 @xl:grid-cols-3">
              {IDS.map((id) => (
                <label
                  key={id}
                  className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-line-strong bg-surface p-4 transition-colors duration-(--dur-1) hover:bg-surface-2 has-checked:border-brand has-checked:bg-brand-soft has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-surface-2 forced-colors:has-checked:outline-2 forced-colors:has-checked:outline-[Highlight]"
                >
                  <input
                    type="radio"
                    name="segment"
                    value={id}
                    checked={picked === id}
                    onChange={() => setPicked(id)}
                    aria-labelledby={`segment-${id}-label`}
                    aria-describedby={`segment-${id}-detail`}
                    className="mt-0.5 size-5 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed"
                  />
                  <span className="min-w-0">
                    <span id={`segment-${id}-label`} className="block font-medium text-ink">
                      {t.options[id].label}
                    </span>
                    <span id={`segment-${id}-detail`} className="block text-sm text-muted">
                      {t.options[id].detail}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={!picked} loading={busy}>
              {busy ? t.saving : t.save}
            </Button>
            {saved ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setPicked(saved);
                  setMessage(null);
                  focusAfter.current = "tip";
                  setEditing(false);
                }}
                disabled={busy}
              >
                {t.cancel}
              </Button>
            ) : null}
            {saved ? (
              <Button variant="ghost" onClick={() => void save(null)} disabled={busy}>
                {t.clear}
              </Button>
            ) : null}
          </div>
        </form>
      )}
      {/* Errors are announced here; success is announced by the toast, so its inline copy is not a live region. */}
      <div role="status" aria-live="polite">
        {message && message.tone !== "ok" ? <Notice tone={message.tone} className="mt-4">{message.text}</Notice> : null}
      </div>
      {message?.tone === "ok" ? (
        <p className="mt-4 flex items-center gap-2 text-sm font-medium text-ok">
          <CheckIcon className="shrink-0" />
          {message.text}
        </p>
      ) : null}
    </Card>
  );
}
