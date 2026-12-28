"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ApiError, api } from "@/lib/client/api";
import { Dialog } from "@/components/ui/overlay";
import { Button, buttonClass, Card, Notice } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.erasure;

interface Result {
  deleted: number;
  factsRemoved: number;
}

/**
 * One delete control: a trigger that opens a confirm dialog. The dialog
 * restates what goes, puts focus on the safe choice ("Keep it"), and returns
 * focus to the trigger when it closes. While the deletion runs it cannot be
 * dismissed, so the result is never lost.
 */
function Control({
  trigger,
  title,
  consequences,
  confirm,
  path,
  onDone,
}: {
  trigger: string;
  title: string;
  consequences: string;
  confirm: string;
  path: string;
  onDone: (r: Result) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keepRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    if (!busy) setOpen(false);
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone(await api<Result>(path, { method: "DELETE" }));
      setOpen(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t.resumeFailed);
    }
    setBusy(false);
  };

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {trigger}
      </Button>
      <Dialog
        open={open}
        onClose={close}
        dismissible={!busy}
        title={title}
        description={consequences}
        initialFocusRef={keepRef}
        footer={
          <>
            <button ref={keepRef} type="button" onClick={close} disabled={busy} className={buttonClass("secondary")}>
              {t.confirmNo}
            </button>
            <Button variant="danger" onClick={run} loading={busy}>
              {busy ? t.deleting : confirm}
            </Button>
          </>
        }
      >
        {error ? (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        ) : null}
      </Dialog>
    </>
  );
}

// Two separate deletions. The first removes only stored resume text and keeps
// every fact; the second also removes the facts read from the resume. Both
// leave the account alone; account deletion is a separate card.
export function DeleteResumeText() {
  const [textDone, setTextDone] = useState<Result | null>(null);
  const [factsDone, setFactsDone] = useState<Result | null>(null);

  return (
    <Card className="space-y-8" aria-labelledby="delete-resume-title">
      <section className="space-y-4">
        <h2 id="delete-resume-title" className="font-serif text-2xl font-semibold text-balance text-ink">
          {t.resumeTitle}
        </h2>
        <p className="max-w-[65ch] text-pretty">{t.resumeBody}</p>
        <p className="max-w-[65ch] text-pretty text-muted">{t.resumeAccountNote}</p>
        <Control
          trigger={t.resumeButton}
          title={t.resumeTitle}
          consequences={t.resumeBody}
          confirm={t.resumeConfirm}
          path="/api/resumes"
          onDone={setTextDone}
        />
        {/* Kept rendered while empty (display:none regions are often not announced); the
            negative margin cancels the stack gap so the empty region takes no space. */}
        <div role="status" aria-live="polite" className="empty:-mt-4">
          {textDone ? <Notice tone="ok">{t.resumeDone(textDone.deleted)}</Notice> : null}
        </div>
      </section>
      <section className="space-y-4 border-t border-line pt-8" aria-labelledby="delete-facts-title">
        <h3 id="delete-facts-title" className="font-serif text-xl font-semibold text-balance text-ink">
          {t.factsTitle}
        </h3>
        <p className="max-w-[65ch] text-pretty">{t.factsBody}</p>
        <Control
          trigger={t.factsButton}
          title={t.factsTitle}
          consequences={t.factsBody}
          confirm={t.factsConfirm}
          path="/api/resumes?facts=upload"
          onDone={setFactsDone}
        />
        <div role="status" aria-live="polite" className="empty:-mt-4">
          {factsDone ? (
            <Notice tone="ok">
              {t.factsDone(factsDone.deleted, factsDone.factsRemoved)}{" "}
              <Link href="/app/resume" className="font-semibold text-brand underline underline-offset-4">
                {t.factsLink}
              </Link>
            </Notice>
          ) : null}
        </div>
      </section>
    </Card>
  );
}
