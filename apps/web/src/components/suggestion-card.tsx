"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { CheckIssue, Suggestion, SuggestionAction } from "@/lib/client/types";
import { DiffText } from "@/components/diff-text";
import { cn } from "@/components/ui/cn";
import { ChevronDownIcon, PencilIcon, UndoIcon } from "@/components/ui/icons";
import { Badge, Button, buttonClass, Card, Notice, Textarea } from "@/components/ui/primitives";
import { useShortcutsEnabled } from "@/components/ui/shortcuts-setting";
import { haptic } from "@/components/ui/use-hotkeys";
import { en } from "@/i18n/en";

const t = en.app.review;

export type ActInput = SuggestionAction;

function StatusBadge({ verdict }: { verdict: Suggestion["check"]["verdict"] }) {
  if (verdict === "pass") return <Badge tone="ok">{t.statusPass}</Badge>;
  if (verdict === "warn") return <Badge tone="warn">{t.statusWarn}</Badge>;
  return <Badge tone="danger">{t.statusBlock}</Badge>;
}

/** Card header: the resume section as an overline, the card's number, and its status. */
function CardHead({ context, index, total, badge }: { context: string; index: number; total: number; badge: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <p className="flex min-w-0 flex-1 basis-48 items-baseline gap-2">
        <span className="tabular shrink-0 text-xs font-medium text-muted" aria-hidden="true">
          {`${index + 1}/${total}`}
        </span>
        <span className="text-overline min-w-0 text-muted wrap-anywhere">{context}</span>
      </p>
      {badge}
    </div>
  );
}

export function SuggestionCard({
  suggestion: s,
  index,
  total,
  busy,
  error,
  highlight,
  onAct,
}: {
  suggestion: Suggestion;
  index: number;
  total: number;
  busy: boolean;
  error: string | null;
  highlight: boolean;
  /** Resolves true when the server accepted the action. */
  onAct: (action: ActInput) => Promise<boolean>;
}) {
  // Advertised only while the account menu's shortcuts switch is on.
  const shortcutsOn = useShortcutsEnabled();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(s.finalText);
  const [sideBySide, setSideBySide] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const compareId = useId();

  // After an action the control the user pressed can disappear (Accept swaps
  // the action row for the decision and Undo, for example). Ask for focus to land on a
  // sensible control inside this same card; the effect tries each candidate
  // until one is on the page and enabled.
  const focusWanted = useRef<string[] | null>(null);
  const [, bump] = useState(0);
  const moveFocusTo = (...candidates: string[]) => {
    focusWanted.current = candidates;
    bump((n) => n + 1);
    // Do not let an old request grab focus much later.
    window.setTimeout(() => {
      if (focusWanted.current === candidates) focusWanted.current = null;
    }, 2000);
  };
  const run = async (action: ActInput, ...focus: string[]) => {
    const ok = await onAct(action);
    // A short tick on touch devices once the server has taken the decision (never before).
    if (ok && (action.action === "accept" || action.action === "reject")) haptic();
    // On failure the pressed control was disabled while it worked; point focus at the message.
    moveFocusTo(...(ok ? focus : ["error", "edit-btn", "undo"]));
    return ok;
  };
  useEffect(() => {
    const wanted = focusWanted.current;
    if (!wanted) return;
    const card = document.getElementById(`sug-${s.id}`);
    for (const c of wanted) {
      const el =
        c === "issue-action"
          ? card?.querySelector<HTMLElement>("[data-issue-actions] button:not([disabled])")
          : document.getElementById(`${c}-${s.id}`);
      if (el && !(el as HTMLButtonElement).disabled) {
        el.focus();
        focusWanted.current = null;
        return;
      }
    }
  });

  const blocked = s.check.verdict === "block";
  const context = s.kind === "summary" ? t.summaryContext : s.context;
  // The card itself takes focus (j/k, "Go to this suggestion") and gets the global focus ring;
  // a card named by a refused export keeps a thicker danger outline.
  const wrapper = cn("rounded-lg outline-offset-4", highlight && "outline-3 outline-danger");

  // A decided card keeps its whole layout, so nothing below it moves when the server
  // replies: only the action row is swapped for the decision and an inline Undo.
  const decided = s.decision !== "pending";
  const accepted = s.decision === "accepted";

  const saveEdit = async () => {
    const text = draft.trim();
    if (!text) return;
    if (await run({ action: "edit", text }, "accept-btn", "edit-btn")) setEditing(false);
  };

  const openEdit = () => {
    setDraft(s.finalText);
    setEditing(true);
  };

  const hasLiveIssues = s.check.issues.some((i) => i.kind !== "blocked");

  return (
    <li id={`sug-${s.id}`} tabIndex={-1} className={wrapper} aria-label={t.cardLabel(index + 1, total)}>
      <Card variant={decided ? "flat" : "raised"} className={cn("@container flex flex-col gap-4", s.decision === "rejected" && "bg-surface-2")}>
        <CardHead context={context} index={index} total={total} badge={<StatusBadge verdict={s.check.verdict} />} />

        <div className="flex flex-col gap-3">
          <h3 className="sr-only">{t.diffLabel}</h3>
          <DiffText before={s.before} after={s.finalText} className="max-w-prose" />
          <div>
            <button
              type="button"
              aria-expanded={sideBySide}
              aria-controls={compareId}
              onClick={() => setSideBySide((v) => !v)}
              className="inline-flex min-h-8 items-center gap-1 rounded-xs text-sm font-semibold text-brand underline-offset-4 hover:underline pointer-coarse:min-h-11"
            >
              <ChevronDownIcon
                aria-hidden="true"
                className={cn("size-4 shrink-0 transition-transform duration-(--dur-2) ease-(--ease-out)", sideBySide && "rotate-180")}
              />
              {sideBySide ? t.hideSideBySide : t.sideBySide}
            </button>
          </div>
          <div id={compareId} hidden={!sideBySide} className="grid gap-3 @md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1 rounded-md border border-line bg-surface-2 p-3">
              <p className="text-overline text-muted">{t.original}</p>
              <p className="leading-relaxed text-pretty wrap-anywhere">{s.before}</p>
            </div>
            <div className="flex min-w-0 flex-col gap-1 rounded-md border border-line bg-surface p-3">
              <p className="text-overline text-muted">{t.suggested}</p>
              <p className="leading-relaxed text-pretty wrap-anywhere">{s.finalText}</p>
            </div>
          </div>
        </div>

        {s.rationale ? (
          <p className="max-w-prose text-sm text-pretty text-muted">
            <span className="font-semibold text-ink">{t.rationale}: </span>
            {s.rationale}
          </p>
        ) : null}

        {s.check.verdict === "warn" && s.check.advisory.length > 0 ? (
          <Notice tone="warn">
            <p>{t.advisoryLead}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {s.check.advisory.map((w) => (
                <li key={w} className="rounded-sm border border-warn bg-surface px-2 py-0.5 text-sm font-semibold wrap-anywhere">
                  {w}
                </li>
              ))}
            </ul>
          </Notice>
        ) : null}

        {blocked ? (
          <div data-testid="issues" className="flex flex-col gap-4 rounded-md border border-danger bg-danger-soft p-4">
            <h4 className="font-semibold text-ink">{t.issuesTitle}</h4>
            <ul className="flex flex-col gap-4">
              {s.check.issues.map((issue: CheckIssue, ii: number) => (
                <li key={`${issue.kind}-${issue.value}`} className="flex flex-col gap-2">
                  <p className="text-pretty wrap-anywhere">{issue.message}</p>
                  {issue.kind === "blocked" ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-sm text-muted">
                        {t.blockedKindNote}{" "}
                        <Link href="/app/resume" className="inline-block min-h-6 py-0.5 font-semibold text-brand underline underline-offset-4">
                          {t.blockedKindLink}
                        </Link>
                      </p>
                      <div data-issue-actions className="flex flex-wrap gap-2">
                        <Button variant="secondary" size="sm" onClick={openEdit} disabled={busy || decided}>
                          {t.editWording}
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => run({ action: "reject" }, "undo")} disabled={busy || decided}>
                          {t.reject}
                        </Button>
                      </div>
                    </div>
                  ) : !issue.value ? null /* nothing to confirm: only the message and the edit control remain (facts_too_large, engine, coverage, unreadable) */ : !decided && confirming === issue.value ? (
                    <div className="flex flex-col gap-3 rounded-sm border border-line bg-surface p-3">
                      <p className="text-pretty wrap-anywhere">{t.confirmAttest(issue.attestAs ?? issue.value)}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          id={`confirm-yes-${ii}-${s.id}`}
                          size="sm"
                          disabled={busy || decided}
                          loading={busy}
                          onClick={async () => {
                            if (await run({ action: "attest", value: issue.value }, "accept-btn", "issue-action", "edit-btn")) {
                              setConfirming(null);
                            }
                          }}
                        >
                          {t.confirmAttestYes}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setConfirming(null);
                            moveFocusTo(`attest-${ii}`);
                          }}
                        >
                          {t.confirmAttestNo}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div data-issue-actions className="flex flex-wrap gap-2">
                      <Button
                        id={`attest-${ii}-${s.id}`}
                        variant="secondary"
                        size="sm"
                        disabled={busy || decided}
                        onClick={() => {
                          setConfirming(issue.value);
                          moveFocusTo(`confirm-yes-${ii}`);
                        }}
                      >
                        {t.attest}
                        <span className="sr-only">{`: ${issue.value}`}</span>
                      </Button>
                      <Button
                        id={`cannot-${ii}-${s.id}`}
                        variant="secondary"
                        size="sm"
                        disabled={busy || decided}
                        onClick={() => run({ action: "cannot_confirm", value: issue.value }, "issue-action", "edit-btn")}
                      >
                        {t.cannotConfirm}
                        <span className="sr-only">{`: ${issue.value}`}</span>
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {hasLiveIssues ? (
              <div>
                <Button variant="secondary" size="sm" onClick={openEdit} disabled={busy || decided}>
                  {t.editWording}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {editing && !decided ? (
          <div className="flex flex-col gap-2">
            <label htmlFor={`edit-${s.id}`} className="block font-medium text-ink">
              {t.editLabel}
            </label>
            <Textarea id={`edit-${s.id}`} rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={saveEdit} disabled={busy || !draft.trim()} loading={busy}>
                {t.editSave}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setEditing(false)} disabled={busy}>
                {t.editCancel}
              </Button>
            </div>
          </div>
        ) : null}

        {error ? (
          <div id={`error-${s.id}`} tabIndex={-1}>
            <Notice tone="danger" role="alert">
              {error}
            </Notice>
          </div>
        ) : null}

        <div className="border-t border-line pt-4">
          {decided ? (
            // One grid cell for both: the unseen copy of the pending row holds its height
            // (the buttons wrap onto two lines on narrow cards).
            <div className="grid *:col-start-1 *:row-start-1">
              {/* Spans, not buttons: nothing here can be found, focused or pressed. */}
              <div aria-hidden="true" className="invisible flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  <span className={buttonClass("primary")}>{t.accept}</span>
                  <span className={buttonClass("secondary")}>{t.reject}</span>
                  <span className={buttonClass("ghost")}>
                    <PencilIcon />
                    {t.edit}
                  </span>
                </div>
                {blocked ? <p className="text-sm font-medium">{t.blockedReason}</p> : null}
              </div>
              <div className="flex min-w-0 flex-col gap-2 self-start">
                <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
                  <Badge tone={accepted ? "ok" : "neutral"}>{accepted ? t.acceptedLine : t.rejectedLine}</Badge>
                  <Button
                    id={`undo-${s.id}`}
                    variant="secondary"
                    disabled={busy}
                    loading={busy}
                    onClick={() => run({ action: "edit", text: s.finalText }, "accept-btn", "edit-btn")}
                  >
                    <UndoIcon />
                    {t.undo}
                    <span className="sr-only">{`: ${context}`}</span>
                  </Button>
                </div>
                {accepted && blocked ? <p className="text-sm font-medium text-danger">{t.exportReasonBlocked}</p> : null}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  id={`accept-btn-${s.id}`}
                  disabled={busy || blocked}
                  aria-describedby={blocked ? `blocked-${s.id}` : undefined}
                  aria-keyshortcuts={shortcutsOn ? "A" : undefined}
                  onClick={() => run({ action: "accept" }, "undo")}
                >
                  {t.accept}
                  <span className="sr-only">{`: ${context}`}</span>
                </Button>
                <Button
                  id={`reject-btn-${s.id}`}
                  variant="secondary"
                  disabled={busy}
                  aria-keyshortcuts={shortcutsOn ? "R" : undefined}
                  onClick={() => run({ action: "reject" }, "undo")}
                >
                  {t.reject}
                  <span className="sr-only">{`: ${context}`}</span>
                </Button>
                <Button id={`edit-btn-${s.id}`} variant="ghost" disabled={busy || editing} onClick={openEdit}>
                  <PencilIcon />
                  {t.edit}
                  <span className="sr-only">{`: ${context}`}</span>
                </Button>
              </div>
              {blocked ? (
                <p id={`blocked-${s.id}`} className="text-sm font-medium text-danger">
                  {t.blockedReason}
                </p>
              ) : null}
            </div>
          )}
        </div>
      </Card>
    </li>
  );
}
