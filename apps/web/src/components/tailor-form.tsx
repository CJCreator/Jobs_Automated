"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { useLlmKey } from "@/lib/client/llm-key";
import { providerLabel, useProviders } from "@/lib/client/providers";
import { trialApi, trialUsable, useTrial } from "@/lib/client/trial";
import type { FactsResponse } from "@/lib/client/types";
import { useApi } from "@/lib/client/use-api";
import { tailorableLines } from "@/lib/facts.mjs";
import { NOTICE_VERSION } from "@/lib/notice.mjs";
import { ErrorState } from "@/components/ui/feedback";
import { SparkleIcon } from "@/components/ui/icons";
import { Badge, Button, buttonClass, Card, Checkbox, Field, Input, Notice, Skeleton, Spinner, Textarea } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

type ConsentState = { noticeVersion: string; accepted: boolean; storageAccepted: boolean };
type FieldName = "title" | "company" | "jd";
type Errors = { title?: string; company?: string; jd?: string; consent?: string };

const t = en.app.tailor;
const MIN = 200;
const MAX = 20000;

/** Error codes a key of the user's own fixes: the recovery is the AI key screen. */
const KEY_CODES = new Set(["no_key", "invalid_key", "model_not_found", "quota", "trial_used_up", "trial_not_verified"]);

/** The same rules on blur, on change once invalid, and on submit. */
function validate(field: FieldName, value: string): string | undefined {
  if (field === "title") return value.trim() ? undefined : t.errTitle;
  if (field === "company") return value.trim() ? undefined : t.errCompany;
  const length = value.trim().length;
  if (length < MIN) return t.errJdShort(MIN);
  if (length > MAX) return t.errJdLong(MAX);
  return undefined;
}

/** Placeholder with the form's box sizes, so nothing jumps when it loads. */
function FormSkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{en.common.loading}</span>
      <Card className="flex flex-col gap-6">
        <div className="grid gap-6 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Skeleton className="h-11 w-40" />
      </Card>
    </div>
  );
}

/** Shown while the AI works: what is happening, how long it takes, and the shape of what is coming. */
function WorkingState() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3 rounded-lg border border-line bg-surface-2 p-4 sm:p-6">
        <Spinner className="mt-1 shrink-0 text-brand" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-semibold text-ink">{t.workingTitle}</p>
          <p className="max-w-[60ch] text-pretty text-muted">{t.workingBody}</p>
          <p className="max-w-[60ch] text-pretty text-sm text-muted">{t.working}</p>
        </div>
      </div>
      <ul aria-hidden="true" className="flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 shadow-1 sm:p-6">
            <div className="flex items-center justify-between gap-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-7 w-32 rounded-full" />
            </div>
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-2/3" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TailorForm() {
  const router = useRouter();
  const { llm, ready } = useLlmKey();
  const { providers } = useProviders();
  const facts = useApi<FactsResponse>("/api/facts");
  // Keyed on the provider: choosing another provider asks again.
  const { trial, loading: trialLoading, reload: reloadTrial } = useTrial();
  // No key of the user's own: the free trial, when this server offers it and some of it is left.
  const onTrial = !llm && trialUsable(trial, "tailorings");
  const consent = useApi<ConsentState>(
    llm ? `/api/consent?provider=${encodeURIComponent(llm.provider)}` : onTrial ? "/api/consent?provider=trial" : "/api/consent",
  );
  const [agreed, setAgreed] = useState(false);

  const [values, setValues] = useState<Record<FieldName, string>>({ title: "", company: "", jd: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<{ message: string; code: string | null } | null>(null);

  if (facts.loading || consent.loading || trialLoading || !ready) return <FormSkeleton />;
  if (facts.error || !facts.data) {
    return (
      <ErrorState
        title={en.common.loadError}
        description={facts.error?.message && facts.error.message !== en.common.loadError ? facts.error.message : undefined}
        retryLabel={en.common.retry}
        onRetry={facts.reload}
      />
    );
  }

  const needConsent = !consent.data?.accepted;
  const hasLines = tailorableLines(facts.data.facts).length > 0;
  const missingKey = !llm && !onTrial;
  const trialUsedUp = !llm && Boolean(trial?.available && trial.verified) && !onTrial;

  if (missingKey || !hasLines) {
    return (
      <Notice tone="warn" title={t.missingTitle}>
        <ul className="mt-2 flex flex-col gap-3">
          {missingKey ? (
            <li className="flex flex-col items-start gap-2">
              <span className="text-pretty">{trialUsedUp ? en.trial.usedUp : t.missingKey}</span>
              <Link href="/app/key" className={buttonClass("secondary", "sm")}>
                {trialUsedUp ? en.trial.addKey : t.missingKeyLink}
              </Link>
            </li>
          ) : null}
          {!hasLines ? (
            <li className="flex flex-col items-start gap-2">
              <span className="text-pretty">{t.missingFacts}</span>
              <Link href="/app/resume" className={buttonClass("secondary", "sm")}>
                {t.missingFactsLink}
              </Link>
            </li>
          ) : null}
        </ul>
      </Notice>
    );
  }

  const length = values.jd.trim().length;

  const setValue = (field: FieldName, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    // Once a field shows an error, re-check it as the user types so the message clears as soon as it is fixed.
    if (errors[field]) setErrors((x) => ({ ...x, [field]: validate(field, value) }));
  };
  const onBlur = (field: FieldName) => {
    // Leaving an untouched empty field says nothing yet; leaving a filled-in or already-flagged one checks it.
    if (!values[field] && !errors[field]) return;
    setErrors((x) => ({ ...x, [field]: validate(field, values[field]) }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {
      title: validate("title", values.title),
      company: validate("company", values.company),
      jd: validate("jd", values.jd),
      consent: needConsent && !agreed ? en.consent.error : undefined,
    };
    setErrors(next);
    if (next.title || next.company || next.jd || next.consent) {
      const first = next.title ? "job-title" : next.company ? "job-company" : next.jd ? "job-jd" : "tailor-consent";
      document.getElementById(first)?.focus();
      return;
    }
    setBusy(true);
    setServerError(null);
    let consentSaved = !needConsent;
    try {
      if (needConsent) {
        await api<{ accepted: boolean }>("/api/consent", {
          method: "POST",
          json: { noticeVersion: NOTICE_VERSION, purpose: "ai_processing", provider: llm ? llm.provider : "trial" },
        });
        consentSaved = true;
        consent.setData({ noticeVersion: NOTICE_VERSION, accepted: true, storageAccepted: true });
      }
      const payload = { title: values.title.trim(), company: values.company.trim(), jdText: values.jd.trim() };
      const res = llm
        ? await api<{ id: string }>("/api/tailorings", { method: "POST", json: payload })
        : await trialApi<{ id: string }>("/api/tailorings", { json: payload });
      router.push(`/app/tailor/${res.id}`);
    } catch (err) {
      // A tab left open across a notice change: ask again.
      if (err instanceof ApiError && err.code === "consent_required") consent.setData({ noticeVersion: NOTICE_VERSION, accepted: false, storageAccepted: consent.data?.storageAccepted ?? false });
      setServerError({
        message: err instanceof ApiError ? err.message : consentSaved ? en.common.loadError : en.consent.saveFailed,
        code: err instanceof ApiError ? err.code : null,
      });
      // The count may have changed (a use taken, or none left): read it again.
      reloadTrial();
      setBusy(false);
    }
  };

  const keyProblem = serverError?.code ? KEY_CODES.has(serverError.code) : false;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6" aria-busy={busy}>
      {onTrial && trial ? (
        <p className="flex flex-wrap items-center gap-3">
          <Badge tone="brand">{t.trialBadge}</Badge>
          <span className="tabular text-sm font-medium text-ink">{en.trial.leftShort(trial.tailoringsLeft)}</span>
        </p>
      ) : null}
      <Card className="flex flex-col gap-6">
        <fieldset className="flex min-w-0 flex-col gap-6 border-0 p-0">
          <legend className="sr-only">{t.stepDetails}</legend>
          <div className="grid gap-6 sm:grid-cols-2">
            <Field id="job-title" label={t.jobTitleLabel} error={errors.title}>
              {(f) => (
                <Input
                  id={f.id}
                  value={values.title}
                  readOnly={busy}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t.jobTitlePlaceholder}
                  aria-describedby={f.describedBy}
                  aria-invalid={f.invalid || undefined}
                  onChange={(e) => setValue("title", e.target.value)}
                  onBlur={() => onBlur("title")}
                />
              )}
            </Field>
            <Field id="job-company" label={t.companyLabel} error={errors.company}>
              {(f) => (
                <Input
                  id={f.id}
                  value={values.company}
                  readOnly={busy}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t.companyPlaceholder}
                  aria-describedby={f.describedBy}
                  aria-invalid={f.invalid || undefined}
                  onChange={(e) => setValue("company", e.target.value)}
                  onBlur={() => onBlur("company")}
                />
              )}
            </Field>
          </div>
          <Field id="job-jd" label={t.jdLabel} hint={t.jdHelp(MIN, MAX)} error={errors.jd}>
            {(f) => (
              <>
                <Textarea
                  id={f.id}
                  rows={12}
                  value={values.jd}
                  readOnly={busy}
                  placeholder={t.jdPlaceholder}
                  // Grows with the pasted text, between 16rem and 32rem, then scrolls.
                  className="field-sizing-content min-h-64 max-h-128"
                  aria-describedby={`${f.describedBy ?? ""} job-jd-count`.trim()}
                  aria-invalid={f.invalid || undefined}
                  onChange={(e) => setValue("jd", e.target.value)}
                  onBlur={() => onBlur("jd")}
                />
                <p id="job-jd-count" className="flex flex-wrap justify-between gap-x-4 text-sm">
                  <span className={length > MAX ? "tabular font-semibold text-danger" : "tabular text-muted"}>{t.jdCount(length, MAX)}</span>
                  {length > 0 && length < MIN ? <span className="tabular text-muted">{t.jdCountLeft(MIN - length)}</span> : null}
                </p>
              </>
            )}
          </Field>
          {needConsent ? (
            <div className="flex flex-col gap-1.5 rounded-md border border-line bg-surface-2 p-4">
              <Checkbox
                id="tailor-consent"
                checked={agreed}
                required
                describedBy={errors.consent ? "tailor-consent-error" : undefined}
                onChange={(e) => {
                  setAgreed(e.target.checked);
                  if (e.target.checked) setErrors((x) => ({ ...x, consent: undefined }));
                }}
                label={
                  <>
                    {llm ? en.consent.lead(providerLabel(llm.provider, providers)) : en.trial.consentLead}{" "}
                    <Link href="/privacy" target="_blank" className="inline-block min-h-6 font-semibold text-brand underline underline-offset-4">
                      {en.consent.linkText}
                    </Link>
                  </>
                }
              />
              {errors.consent ? (
                <p id="tailor-consent-error" className="text-sm font-medium text-danger">
                  {errors.consent}
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-6">
            <Button id="tailor-submit" type="submit" size="lg" loading={busy}>
              {busy ? <Spinner /> : <SparkleIcon />}
              {t.submit}
            </Button>
          </div>
        </fieldset>
      </Card>

      {serverError ? (
        <Notice tone="danger" role="alert" title={t.errorTitle}>
          <p className="text-pretty">{serverError.message}</p>
          {keyProblem ? (
            <Link href="/app/key" className={buttonClass("secondary", "sm", "mt-3")}>
              {serverError.code === "trial_used_up" ? en.trial.addKey : t.errorKeyAction}
            </Link>
          ) : (
            <p className="mt-1 text-sm text-muted">{t.errorRetryHint}</p>
          )}
        </Notice>
      ) : null}

      {/* A permanent live region: its content is swapped in, which screen readers announce reliably. */}
      <div role="status" aria-live="polite">
        {busy ? <WorkingState /> : null}
      </div>
    </form>
  );
}
