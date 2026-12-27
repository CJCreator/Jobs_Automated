"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import { clearLlmKey } from "@/lib/client/llm-key";
import { Dialog } from "@/components/ui/overlay";
import { Button, Card, Field, Input, Notice, Spinner } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.app.privacy;
const e = en.erasure;

export function DeleteAccount({ signOutAction }: { signOutAction: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Runs after the Dialog's own effect has opened it, so this wins over its default focus.
  // The Dialog returns focus to the trigger when it closes.
  useEffect(() => {
    if (open) document.getElementById("delete-confirm")?.focus();
  }, [open]);

  const close = () => {
    setOpen(false);
    setTyped("");
    setError(null);
  };

  const onDelete = async () => {
    setBusy(true);
    setError(null);
    try {
      await api<{ ok: true }>("/api/account", { method: "DELETE" });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.deleteFailed);
      setBusy(false);
      return;
    }
    clearLlmKey();
    // The account is gone; this clears the session cookie and goes home.
    await signOutAction();
  };

  // Only once what is typed can no longer become the word, so it never nags mid-typing.
  const mismatch = typed !== "" && !t.deleteWord.startsWith(typed);

  return (
    <Card className="space-y-4 border-t-4 border-t-danger bg-danger-soft!" role="group" aria-labelledby="delete-title">
      <h3 id="delete-title" className="font-serif text-xl font-semibold text-ink">
        {t.deleteTitle}
      </h3>
      <p>{t.deleteBody}</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {e.accountTrigger}
      </Button>

      <Dialog
        open={open}
        onClose={close}
        dismissible={!busy}
        title={t.deleteTitle}
        footer={
          <>
            <Button variant="secondary" onClick={close} disabled={busy}>
              {e.accountCancel}
            </Button>
            <Button variant="danger" onClick={onDelete} disabled={typed !== t.deleteWord} loading={busy}>
              {busy ? <Spinner /> : null}
              {busy ? t.deleting : t.deleteButton}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="font-medium">{e.accountListTitle}</p>
            <ul className="mt-2 list-disc space-y-1 ps-6">
              {e.accountList.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-muted">{e.accountKept}</p>
          <Field id="delete-confirm" label={t.deleteLabel} error={mismatch ? e.accountMismatch(t.deleteWord) : undefined}>
            {(f) => (
              <Input
                id={f.id}
                value={typed}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-describedby={f.describedBy}
                aria-invalid={f.invalid || undefined}
                onChange={(ev) => setTyped(ev.target.value)}
                disabled={busy}
              />
            )}
          </Field>
          <div role="status" aria-live="polite">
            {error ? <Notice tone="danger">{error}</Notice> : null}
          </div>
        </div>
      </Dialog>
    </Card>
  );
}
