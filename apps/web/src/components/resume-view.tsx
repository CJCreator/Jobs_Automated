"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { useApi } from "@/lib/client/use-api";
import { useLlmKey } from "@/lib/client/llm-key";
import { providerLabel, useProviders } from "@/lib/client/providers";
import { trialApi, trialUsable, useTrial } from "@/lib/client/trial";
import type { Facts, FactsResponse, FactsSave } from "@/lib/client/types";
import { confirmationCounts } from "@/lib/facts.mjs";
import { NOTICE_VERSION } from "@/lib/notice.mjs";
import { FactEditor } from "@/components/fact-editor";
import { DropZone } from "@/components/resume/drop-zone";
import { ResumeSkeleton } from "@/components/resume/resume-skeleton";
import { cn } from "@/components/ui/cn";
import { ErrorState, useToast } from "@/components/ui/feedback";
import { AlertIcon, BlockIcon, CheckIcon, ChevronRightIcon, FileTextIcon } from "@/components/ui/icons";
import { Meter } from "@/components/ui/layout";
import { Button, buttonClass, Card, Checkbox, Notice, Spinner } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.app.resume;
const MAX_BYTES = 5 * 1024 * 1024;

export function ResumeView() {
  const { llm, ready } = useLlmKey();
  const { providers } = useProviders();
  const { toast } = useToast();

  const { trial, loading: trialLoading, reload: reloadTrial } = useTrial();
  // No key of the user's own: the free trial, when this server offers it and some of it is left.
  const onTrial = !llm && trialUsable(trial, "uploads");
  // Keyed on the provider, so choosing another one asks again.
  const consentState = useApi<{ noticeVersion: string; accepted: boolean; storageAccepted: boolean }>(
    llm ? `/api/consent?provider=${encodeURIComponent(llm.provider)}` : onTrial ? "/api/consent?provider=trial" : "/api/consent",
  );
  const [storageAgreed, setStorageAgreed] = useState(false);

  const [facts, setFacts] = useState<Facts | null>(null);
  // Bumped whenever the facts are replaced from the server (load, upload), so the
  // editor drops Undo offers that belong to the facts that were replaced.
  const [generation, setGeneration] = useState(0);
  const [saved, setSaved] = useState("");
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  // Whether the account had no facts when the page loaded. It fixes where the
  // upload card sits for the whole visit (first when empty, last otherwise), so
  // the page never rearranges itself under the user.
  const [startedEmpty, setStartedEmpty] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadDone, setUploadDone] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const focusAfterUpload = useRef<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ tone: "ok" | "danger"; text: string; hint?: string } | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    api<FactsResponse>("/api/facts", { signal: controller.signal })
      .then((res) => {
        setFacts(res.facts);
        setGeneration((g) => g + 1);
        setSaved(JSON.stringify(res.facts));
        setStartedEmpty(confirmationCounts(res.facts).total === 0);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(e instanceof ApiError ? e : new ApiError(0, "network", en.common.loadError));
        setLoading(false);
      });
    return () => controller.abort();
  }, [nonce]);

  // The first paint waits for the facts, the key and the trial count together,
  // so late answers do not push the page around (CLS). Latched: later reloads of
  // the trial count or the consent never bring the skeleton back.
  const [booted, setBooted] = useState(false);
  if (!booted && !loading && ready && !trialLoading) setBooted(true);

  const dirty = facts !== null && JSON.stringify(facts) !== saved;

  // Warn before the tab closes or reloads with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const counts = useMemo(() => (facts ? confirmationCounts(facts) : { confirmed: 0, total: 0 }), [facts]);
  const canTailor = facts ? facts.experience.some((j) => j.confirmed && j.bullets.some((b) => b.confirmed)) : false;

  const announce = useCallback((m: string) => setAnnouncement(m), []);

  const onChange = (next: Facts) => {
    setFacts(next);
    setSaveMessage(null);
  };

  const onUpload = async () => {
    let ok = true;
    if (!file) {
      setFileError(t.errorNoFile);
      ok = false;
    } else if (!(file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
      setFileError(t.errorNotPdf);
      ok = false;
    } else if (file.size > MAX_BYTES) {
      setFileError(t.errorTooBig);
      ok = false;
    } else setFileError(null);
    if (!consent) {
      setConsentError(en.consent.error);
      ok = false;
    } else setConsentError(null);
    if (!ok || !file) return;

    setUploading(true);
    setUploadError(null);
    setUploadDone(false);
    let consentSaved = false;
    try {
      // The server records the agreement and refuses the upload without it.
      await api<{ accepted: boolean }>("/api/consent", {
        method: "POST",
        json: { noticeVersion: NOTICE_VERSION, purpose: "ai_processing", provider: llm ? llm.provider : "trial" },
      });
      consentSaved = true;
      consentState.setData({ noticeVersion: NOTICE_VERSION, accepted: true, storageAccepted: true });
      const form = new FormData();
      form.append("file", file);
      const res = llm
        ? await api<FactsResponse>("/api/resume", { method: "POST", form })
        : await trialApi<FactsResponse>("/api/resume", { form });
      reloadTrial();
      setFacts(res.facts);
      setGeneration((g) => g + 1);
      setSaved(JSON.stringify(res.facts));
      setUploadDone(true);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setAnnouncement(t.done);
      focusAfterUpload.current = "facts-heading";
    } catch (e) {
      setUploadError(e instanceof ApiError ? e.message : consentSaved ? en.common.loadError : en.consent.saveFailed);
      // The count may have changed (a use taken, or none left): read it again.
      reloadTrial();
      focusAfterUpload.current = "upload-error";
    } finally {
      setUploading(false);
    }
  };

  // The upload form is disabled while it works, which drops focus to the top of
  // the page. Put it on the result instead: the facts to review, or the error.
  useEffect(() => {
    if (uploading || !focusAfterUpload.current) return;
    const el = document.getElementById(focusAfterUpload.current);
    if (el) {
      el.focus();
      focusAfterUpload.current = null;
    }
  });

  // Loaded with the provider's consent; until it answers, ask rather than assume.
  const needStorage = !consentState.data?.storageAccepted;

  const onSave = async () => {
    if (!facts) return;
    if (needStorage && !storageAgreed) {
      setSaveMessage({ tone: "danger", text: en.consentStorage.error });
      // Take the user to the box they need to tick.
      document.getElementById("storage-consent")?.focus();
      return;
    }
    setSaving(true);
    setSaveMessage(null);
    try {
      if (needStorage) {
        await api<{ accepted: boolean }>("/api/consent", {
          method: "POST",
          json: { noticeVersion: NOTICE_VERSION, purpose: "storage" },
        });
        consentState.setData({
          noticeVersion: NOTICE_VERSION,
          accepted: consentState.data?.accepted ?? false,
          storageAccepted: true,
        });
      }
      // The server keeps its own can't-confirm list; entries the user removed here are named explicitly.
      const stored = JSON.parse(saved) as Facts;
      const removeCannotConfirm = stored.cannotConfirm.filter((c) => !facts.cannotConfirm.includes(c));
      const body: FactsSave = { facts, removeCannotConfirm };
      const res = await api<FactsResponse>("/api/facts", { method: "PUT", json: body });
      setFacts(res.facts);
      setSaved(JSON.stringify(res.facts));
      setSaveMessage({ tone: "ok", text: t.saveDone });
      toast({ title: t.saveToast, description: t.saveToastBody, tone: "ok" });
    } catch (e) {
      if (e instanceof ApiError && e.code === "storage_consent_required") {
        consentState.setData({
          noticeVersion: NOTICE_VERSION,
          accepted: consentState.data?.accepted ?? false,
          storageAccepted: false,
        });
      }
      setSaveMessage({ tone: "danger", text: e instanceof ApiError ? e.message : t.saveFailed, hint: t.saveFailedHint });
    } finally {
      setSaving(false);
    }
  };

  const noKey = ready && !llm && !onTrial && !trialLoading;
  const trialUsedUp = !llm && Boolean(trial?.available && trial.verified) && !onTrial;

  /* ---------- Upload card: first on an empty account, last otherwise ---------- */

  const emptyNow = counts.total === 0;
  const uploadCard = (mode: "empty" | "error" | "reupload") => {
    const lead = mode !== "reupload";
    return (
      <Card className="space-y-6" aria-labelledby="upload-title">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-md border border-line bg-surface-2 text-muted [&>svg]:size-6"
          >
            <FileTextIcon />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 id="upload-title" className="font-serif text-2xl font-semibold text-balance text-ink">
              {mode === "empty" && emptyNow ? t.emptyTitle : mode === "reupload" ? t.reuploadTitle : t.uploadTitle}
            </h2>
            {mode === "empty" ? <p className="max-w-[60ch] text-pretty text-muted">{t.emptyBody}</p> : null}
          </div>
        </div>

        {noKey ? (
          <Notice tone="warn" title={t.noKeyTitle}>
            <p>{trialUsedUp ? en.trial.usedUpUploads : t.noKeyBody}</p>
            <Link href="/app/key" className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand underline underline-offset-4">
              {trialUsedUp ? en.trial.addKey : t.noKeyLink}
              <ChevronRightIcon className="rtl:-scale-x-100" />
            </Link>
          </Notice>
        ) : null}

        {onTrial && trial ? <p className="tabular font-medium">{en.trial.leftUploads(trial.uploadsLeft)}</p> : null}

        <fieldset disabled={noKey || uploading || !ready} className="min-w-0 space-y-6 border-0 p-0">
          <legend className="sr-only">{t.uploadTitle}</legend>
          <DropZone
            inputRef={fileInput}
            file={file}
            error={fileError}
            disabled={noKey || uploading || !ready}
            onFile={(f) => {
              setFile(f);
              setFileError(null);
            }}
          />

          <div className="space-y-2">
            <Checkbox
              id="resume-consent"
              checked={consent}
              required
              describedBy={consentError ? "resume-consent-error" : undefined}
              onChange={(e) => {
                setConsent(e.target.checked);
                if (e.target.checked) setConsentError(null);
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
            {consentError ? (
              <p id="resume-consent-error" className="flex items-start gap-1.5 ps-8 text-sm font-medium text-danger">
                <BlockIcon className="mt-0.5 shrink-0" />
                <span>{consentError}</span>
              </p>
            ) : null}
          </div>

          <Button id="upload-resume" variant={lead ? "primary" : "secondary"} onClick={onUpload} loading={uploading}>
            {t.uploadButton}
          </Button>
        </fieldset>

        {/* Kept rendered while empty, so the status is announced; the negative margin
            cancels the card's stack gap while it is empty. */}
        <div role="status" aria-live="polite" className="space-y-4 empty:-mt-6">
          {uploading ? (
            <Notice tone="info">
              <span className="flex items-center gap-2">
                <Spinner />
                {t.working}
              </span>
            </Notice>
          ) : null}
          {uploadDone ? <Notice tone="ok">{t.done}</Notice> : null}
        </div>
        {uploadError ? (
          <div id="upload-error" tabIndex={-1}>
            <Notice tone="danger" role="alert">
              {uploadError}
            </Notice>
          </div>
        ) : null}
      </Card>
    );
  };

  /* ---------- Render ---------- */

  const showSkeleton = !booted || loading;

  return (
    <div className="space-y-10 sm:space-y-12">
      {showSkeleton ? (
        <ResumeSkeleton />
      ) : loadError || !facts ? (
        <>
          <ErrorState
            title={t.loadErrorTitle}
            description={loadError?.message ?? en.common.loadError}
            hint={t.loadErrorHint}
            retryLabel={en.common.retry}
            onRetry={() => setNonce((n) => n + 1)}
          />
          {uploadCard("error")}
        </>
      ) : (
        <>
          {/* Progress: the one place the total is written out, and the next step. */}
          <Card className="space-y-4">
            <Meter
              progress
              label={t.meterLabel}
              valueText={t.summaryBar(counts.confirmed, counts.total)}
              value={counts.confirmed}
              max={Math.max(counts.total, 1)}
            />
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2">
              {canTailor ? (
                <Link href="/app/tailor" className={buttonClass("secondary")}>
                  {t.toTailoring}
                  <ChevronRightIcon className="rtl:-scale-x-100" />
                </Link>
              ) : (
                <p className="max-w-[60ch] text-sm text-muted">{t.needBullet}</p>
              )}
            </div>
          </Card>

          {startedEmpty ? uploadCard("empty") : null}

          <div className="space-y-8">
            <div className="space-y-8">
              <h2 id="facts-heading" tabIndex={-1} className="font-serif text-3xl font-semibold text-balance text-ink">
                {t.factsTitle}
              </h2>

              <FactEditor facts={facts} generation={generation} onChange={onChange} announce={announce} />

              {needStorage && !consentState.loading ? (
                <div className="space-y-1 rounded-lg border border-line bg-surface-2 p-4 sm:p-6">
                  <p className="text-overline text-muted">{t.storageTitle}</p>
                  <Checkbox
                    id="storage-consent"
                    checked={storageAgreed}
                    onChange={(e) => {
                      setStorageAgreed(e.target.checked);
                      if (e.target.checked) setSaveMessage(null);
                    }}
                    label={
                      <>
                        {en.consentStorage.lead}{" "}
                        <Link href="/privacy" target="_blank" className="inline-block min-h-6 font-semibold text-brand underline underline-offset-4">
                          {en.consent.linkText}
                        </Link>
                      </>
                    }
                  />
                </div>
              ) : null}
            </div>

            {/* Save bar: in the normal flow at every width, after the facts, so it never
                covers a focused field (WCAG 2.4.11). The progress meter above stays the anchor. */}
            <div className="rounded-lg border border-line bg-surface p-3 shadow-1 sm:px-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <p className="tabular text-sm font-semibold text-ink">{t.progressShort(counts.confirmed, counts.total)}</p>
                <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
                  {/* Errors are announced here; success is announced once, by the toast,
                      so the "Facts saved." line below is visible but not live. */}
                  <div role="status" aria-live="polite" className="empty:-mt-1">
                    {saveMessage?.tone === "danger" ? (
                      <p className="flex items-start gap-1.5 text-sm font-medium text-danger">
                        <BlockIcon className="mt-0.5 shrink-0" />
                        <span>{saveMessage.text}</span>
                      </p>
                    ) : null}
                  </div>
                  {saveMessage?.tone === "ok" ? (
                    <p className="flex items-start gap-1.5 text-sm font-medium text-ok">
                      <CheckIcon className="mt-0.5 shrink-0" />
                      <span>{saveMessage.text}</span>
                    </p>
                  ) : null}
                  {saveMessage?.hint ? <p className="text-sm text-muted">{saveMessage.hint}</p> : null}
                  {!saveMessage ? (
                    <p className={cn("flex items-center gap-1.5 text-sm font-medium", dirty ? "text-warn" : "text-muted")}>
                      {dirty ? <AlertIcon className="shrink-0" /> : <CheckIcon className="shrink-0" />}
                      {saving ? t.saving : dirty ? t.unsaved : t.allSaved}
                    </p>
                  ) : null}
                </div>
                <Button id="save-facts" onClick={onSave} loading={saving} className="ms-auto">
                  {t.saveFacts}
                </Button>
              </div>
            </div>
          </div>

          {!startedEmpty ? uploadCard("reupload") : null}
        </>
      )}

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
