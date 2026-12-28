"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { formatDate } from "@/lib/client/format";
import { clearLlmKey, getLlmKey, maskKey, setLlmKey, useLlmKey } from "@/lib/client/llm-key";
import { providerLabel, useProviders } from "@/lib/client/providers";
import { useTrial } from "@/lib/client/trial";
import type { ModelOption, ProviderId, VerifyResponse } from "@/lib/client/types";
import { useToast } from "@/components/ui/feedback";
import { ExternalLinkIcon, EyeIcon, EyeOffIcon } from "@/components/ui/icons";
import { Tooltip } from "@/components/ui/overlay";
import { Button, Card, Field, IconButton, Input, Notice, RadioCardGroup, Select } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.app.key;

interface Verified {
  provider: ProviderId;
  key: string;
  models: ModelOption[];
  recommended: string | null;
}

/** `where` says which card shows the message: the saved-key summary or the entry form. */
interface Status {
  where: "saved" | "form";
  tone: "ok" | "danger" | "info";
  text: string;
  help?: string;
}

export function KeyView() {
  const { llm, ready } = useLlmKey();
  const { providers } = useProviders();
  const { trial } = useTrial();
  const { toast } = useToast();
  const [provider, setProvider] = useState<ProviderId>("gemini");
  const [keyInput, setKeyInput] = useState("");
  const [show, setShow] = useState(false);
  const [checking, setChecking] = useState<Status["where"] | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [verified, setVerified] = useState<Verified | null>(null);
  const [model, setModel] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Saving, replacing or forgetting the key removes the control that was used.
  // Send focus somewhere sensible instead of letting it fall to the top of the page.
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  useEffect(() => {
    if (!focusTarget) return;
    const el = document.getElementById(focusTarget);
    if (el) {
      el.focus();
      setFocusTarget(null);
    }
  });

  const selected = providers.find((p) => p.id === provider) ?? providers[0];
  // A check only counts for the exact provider and key it was run on.
  const canSave = Boolean(verified && verified.provider === provider && verified.key === keyInput.trim());
  const showForm = !llm || replacing;
  // Cards up to four choices; a longer list reads better as a native select.
  const asCards = providers.length <= 4;

  const reset = () => {
    setVerified(null);
    setStatus(null);
    setFieldError(null);
  };

  /** Drops everything typed into the form, the key included. */
  const clearForm = () => {
    setKeyInput("");
    setShow(false);
    reset();
  };

  // One token per check. Forget, Replace and Cancel bump it, so a reply that
  // arrives after them is ignored: it can neither post a status nor mark a
  // cleared key as checked.
  const checkToken = useRef(0);
  const dropRunningCheck = () => {
    checkToken.current += 1;
    setChecking(null);
  };

  /** Resolves to the reply, or null when the key does not work or the reply is stale. */
  const runCheck = async (where: Status["where"], p: ProviderId, key: string) => {
    const token = ++checkToken.current;
    const current = () => token === checkToken.current;
    setChecking(where);
    setStatus({ where, tone: "info", text: t.checking });
    try {
      const res = await api<VerifyResponse>("/api/keys/verify", { method: "POST", llmOverride: { provider: p, key } });
      if (!current()) return null;
      if (res.ok) {
        setStatus({ where, tone: "ok", text: t.working(res.models.length) });
        return res;
      }
      // The help speaks of the key field, which only the form has.
      setStatus({ where, tone: "danger", text: t.notWorking(res.message), help: where === "form" ? t.wrongKeyHelp : undefined });
    } catch (e) {
      if (!current()) return null;
      // The request itself failed (network, rate limit): its message says what to do.
      setStatus({ where, tone: "danger", text: t.notWorking(e instanceof ApiError ? e.message : en.common.loadError) });
    } finally {
      if (current()) setChecking(null);
    }
    return null;
  };

  const onCheck = async () => {
    if (checking) return;
    const key = keyInput.trim();
    if (!key) {
      setFieldError(t.emptyKey);
      return;
    }
    setFieldError(null);
    setVerified(null);
    const res = await runCheck("form", provider, key);
    if (res) {
      setVerified({ provider, key, models: res.models, recommended: res.recommended });
      setModel(res.recommended ?? res.models[0]?.id ?? "");
    }
  };

  const onSave = () => {
    if (!verified || !canSave || !model) return;
    setLlmKey({ provider: verified.provider, key: verified.key, model, verifiedAt: new Date().toISOString() });
    setKeyInput("");
    setVerified(null);
    setShow(false);
    setReplacing(false);
    setStatus({ where: "saved", tone: "ok", text: t.saved });
    setFocusTarget("saved-key-title");
  };

  const onCheckSaved = async () => {
    if (!llm || checking) return;
    const res = await runCheck("saved", llm.provider, llm.key);
    // Never bring back a key that was forgotten or replaced while the check ran.
    if (res && getLlmKey() === llm) setLlmKey({ ...llm, verifiedAt: new Date().toISOString() });
  };

  const onReplace = () => {
    dropRunningCheck();
    clearForm();
    setReplacing(true);
    setFocusTarget("llm-key");
  };

  const onCancelReplace = () => {
    dropRunningCheck();
    clearForm();
    setReplacing(false);
    setFocusTarget("replace-key");
  };

  // Immediate and final: an undo would mean holding on to a key the user asked us to forget.
  const onForget = () => {
    dropRunningCheck();
    clearLlmKey();
    clearForm();
    setReplacing(false);
    // One announcement: the toast. The form coming back shows the key is gone.
    setStatus(null);
    toast({ tone: "ok", title: t.forgottenTitle, description: t.forgottenBody });
    setFocusTarget("key-form-title");
  };

  const statusRegion = (where: Status["where"]) => {
    const s = status?.where === where ? status : null;
    return (
      <div role="status" aria-live="polite">
        {s ? (
          <Notice tone={s.tone} title={s.help ? s.text : undefined}>
            {s.help ?? s.text}
          </Notice>
        ) : null}
      </div>
    );
  };

  const chooseProvider = (p: ProviderId) => {
    setProvider(p);
    reset();
  };

  return (
    <div className="space-y-8">
      {ready && llm ? (
        <Card className="@container space-y-4" role="group" aria-labelledby="saved-key-title">
          <h2 id="saved-key-title" tabIndex={-1} className="font-serif text-2xl font-semibold text-ink">
            {t.savedTitle}
          </h2>
          <dl className="grid gap-4 @md:grid-cols-3">
            <div className="min-w-0">
              <dt className="text-overline text-muted">{t.savedProvider}</dt>
              <dd className="mt-1 break-words font-medium">{providerLabel(llm.provider, providers)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-overline text-muted">{t.savedModel}</dt>
              <dd className="mt-1 break-words font-medium">{llm.model}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-overline text-muted">{t.savedKey}</dt>
              <dd className="tabular mt-1 break-all font-medium">{maskKey(llm.key)}</dd>
            </div>
          </dl>
          <p className="tabular text-sm text-muted">{t.savedChecked(formatDate(llm.verifiedAt, true))}</p>
          <div className="flex flex-wrap gap-3">
            {replacing ? null : (
              <Button id="replace-key" variant="secondary" onClick={onReplace}>
                {t.replaceKey}
              </Button>
            )}
            {/* Busy while any check runs, so a check never races Forget or another check. */}
            <Button variant="ghost" onClick={onCheckSaved} loading={!!checking}>
              {t.checkAgain}
            </Button>
            <Button variant="ghost" onClick={onForget} loading={!!checking}>
              {t.forgetKey}
            </Button>
          </div>
          {statusRegion("saved")}
        </Card>
      ) : null}

      {showForm ? (
        <Card className="space-y-6" role="group" aria-labelledby="key-form-title">
          <h2 id="key-form-title" tabIndex={-1} className="font-serif text-2xl font-semibold text-ink">
            {llm ? t.replaceTitle : t.addTitle}
          </h2>

          <div className="space-y-2">
            {asCards ? (
              <RadioCardGroup
                name="provider"
                legend={t.providerLabel}
                options={providers.map((p) => ({ value: p.id, label: p.label }))}
                value={provider}
                onChange={chooseProvider}
              />
            ) : (
              <Field id="provider" label={t.providerLabel}>
                {(f) => (
                  <Select id={f.id} value={provider} onChange={(e) => chooseProvider(e.target.value as ProviderId)}>
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            <p className="text-sm text-muted">{t.freeNote}</p>
            {/* Always takes its line, so picking a provider without a link moves nothing. */}
            <p className="min-h-8 pointer-coarse:min-h-11">
              {selected.keyUrl ? (
                <a
                  href={selected.keyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-8 items-center gap-2 py-1 text-brand underline underline-offset-4 pointer-coarse:min-h-11"
                >
                  {t.getKey(selected.label)}
                  <ExternalLinkIcon />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : null}
            </p>
          </div>

          <Field id="llm-key" label={t.keyLabel} hint={selected.keyHint ? `${t.keyHelp} ${selected.keyHint}.` : t.keyHelp} error={fieldError}>
            {(f) => (
              <div className="flex gap-2">
                <Input
                  id={f.id}
                  type={show ? "text" : "password"}
                  inputMode="text"
                  // "new-password" and the ignore flags keep password managers from filling or saving the key.
                  autoComplete="new-password"
                  data-1p-ignore
                  data-lpignore="true"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={keyInput}
                  aria-describedby={f.describedBy}
                  aria-invalid={f.invalid || undefined}
                  className="min-w-0"
                  onChange={(e) => {
                    setKeyInput(e.target.value);
                    reset();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void onCheck();
                  }}
                />
                <Tooltip content={show ? t.hide : t.show}>
                  <IconButton label={show ? t.hide : t.show} aria-pressed={show} variant="secondary" onClick={() => setShow((v) => !v)}>
                    {show ? <EyeOffIcon /> : <EyeIcon />}
                  </IconButton>
                </Tooltip>
              </div>
            )}
          </Field>

          <div className="flex flex-wrap gap-3">
            {/* One primary per card: once the key is verified, saving it takes over. */}
            <Button id="check-key" variant={canSave ? "secondary" : "primary"} onClick={onCheck} loading={!!checking}>
              {t.check}
            </Button>
            {llm ? (
              <Button variant="ghost" onClick={onCancelReplace} loading={!!checking}>
                {t.cancelReplace}
              </Button>
            ) : null}
          </div>

          {statusRegion("form")}

          {verified && canSave ? (
            <div className="space-y-4 border-t border-line pt-6">
              <Field id="model" label={t.modelLabel}>
                {(f) => (
                  <Select id={f.id} value={model} onChange={(e) => setModel(e.target.value)}>
                    {verified.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                        {m.id === verified.recommended ? ` (${t.modelRecommended})` : ""}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Button id="save-key" onClick={onSave} disabled={!model}>
                {t.saveButton}
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted">{t.keyRequiredHint}</p>
          )}
        </Card>
      ) : null}

      {/* Below the form: it loads late, and nothing already on screen should move. */}
      {ready && !llm && trial?.available ? (
        <Notice tone="info" title={en.trial.keyTitle}>
          <p>{en.trial.keyBody}</p>
          <p className="tabular mt-2 font-medium">
            {trial.verified ? en.trial.left(trial.tailoringsLeft, trial.uploadsLeft) : en.trial.notVerified}
          </p>
        </Notice>
      ) : null}
    </div>
  );
}
