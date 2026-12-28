"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, apiBlob, ApiError } from "@/lib/client/api";
import { download } from "@/lib/client/download";
import type { CheckIssue, Coverage, Suggestion, SuggestionAction, Tailoring } from "@/lib/client/types";
import { KeywordCoverage } from "@/components/keyword-coverage";
import { ReviewActionBar } from "@/components/review/review-action-bar";
import { matchesFilter, useReviewFilter, type ReviewFilter } from "@/components/review/review-filter";
import { ReviewSkeleton } from "@/components/review/review-skeleton";
import { ShortcutsHint } from "@/components/review/shortcuts-hint";
import { SuggestionCard } from "@/components/suggestion-card";
import { EmptyState, ErrorState, useToast } from "@/components/ui/feedback";
import { ChevronDownIcon, SparkleIcon } from "@/components/ui/icons";
import { PageHeader, Stat } from "@/components/ui/layout";
import { Breadcrumbs, SegmentedControl } from "@/components/ui/navigation";
import { Button, buttonClass, Card, Notice } from "@/components/ui/primitives";
import { useHotkeys } from "@/components/ui/use-hotkeys";
import { en } from "@/i18n/en";

const t = en.app.review;

function safeFilename(title: string, company: string) {
  const base = `Resume - ${title} - ${company}`.replace(/[^\p{L}\p{N} _.-]+/gu, "").replace(/\s+/g, " ").trim();
  return `${base || "Resume"}.pdf`;
}

/** Refused issues grouped by the suggestion they came from; those with no suggestion share one group. */
function groupIssues(issues: CheckIssue[], known: { id: string }[]) {
  const groups: { sid: string | null; line: string; issues: CheckIssue[] }[] = [];
  for (const issue of issues) {
    // A suggestion this page does not list cannot be numbered or scrolled to.
    const sid = issue.sid && known.some((s) => s.id === issue.sid) ? issue.sid : null;
    let group = groups.find((g) => g.sid === sid);
    if (!group) {
      group = { sid, line: issue.line ?? "", issues: [] };
      groups.push(group);
    }
    group.issues.push(issue);
  }
  return groups;
}

/** The suggestion's 1-based place in the full list, as its card is numbered (filters never renumber). */
function lineNumber(suggestions: { id: string }[], sid: string) {
  return suggestions.findIndex((s) => s.id === sid) + 1;
}

/**
 * Controls inside the list keep clear of the action bar when focus scrolls them
 * into view: below md the bar is docked at the bottom, at md and up it sticks
 * under the header (the html scroll-padding already covers the header itself).
 */
const clearOfBar =
  "[&_:is(li,button,a,input,textarea,summary)]:scroll-mb-32 md:[&_:is(li,button,a,input,textarea,summary)]:scroll-mb-0 md:[&_:is(li,button,a,input,textarea,summary)]:scroll-mt-40";

const CARD_SELECTOR = '[data-review-list] > li[id^="sug-"]';

export function ReviewView({ id }: { id: string }) {
  const [tailoring, setTailoring] = useState<Tailoring | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<{ id: string; message: string } | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const [exporting, setExporting] = useState(false);
  const [exportProblem, setExportProblem] = useState<{ message: string; issues: CheckIssue[] } | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const [filter, setFilter] = useReviewFilter();
  // Cards acted on under a filter stay in view until the filter changes, so a
  // card never vanishes from under the user's focus (and its Undo stays reachable).
  const [pin, setPin] = useState<{ filter: ReviewFilter; ids: string[] }>({ filter: "all", ids: [] });
  const pinned = pin.filter === filter ? pin.ids : [];
  // A card to scroll to and focus once it is rendered (it may need a filter change first).
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const { toast } = useToast();
  // The latest tailoring, for a toast Undo pressed after later changes.
  const latestTailoring = useRef(tailoring);
  useEffect(() => {
    latestTailoring.current = tailoring;
  }, [tailoring]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    api<{ tailoring: Tailoring }>(`/api/tailorings/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((res) => {
        setTailoring(res.tailoring);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return;
        setError(e instanceof ApiError ? e : new ApiError(0, "network", en.common.loadError));
        setLoading(false);
      });
    return () => controller.abort();
  }, [id, nonce]);

  // Coverage is information only. It is refetched whenever the accepted lines change and a failure here never blocks the page.
  const [coverage, setCoverage] = useState<Coverage | null>(null);
  const acceptedKey = useMemo(
    () => (tailoring?.suggestions ?? []).filter((s) => s.decision === "accepted").map((s) => `${s.ref}:${s.finalText}`).join("\n"),
    [tailoring],
  );
  const loaded = tailoring !== null;
  // A different tailoring never shows the previous one's numbers.
  useEffect(() => setCoverage(null), [id]);
  useEffect(() => {
    if (!loaded) return;
    const controller = new AbortController();
    api<Coverage>(`/api/tailorings/${encodeURIComponent(id)}/coverage`, { signal: controller.signal })
      .then((res) => setCoverage(res))
      .catch(() => {
        if (!controller.signal.aborted) setCoverage(null);
      });
    return () => controller.abort();
  }, [id, loaded, acceptedKey]);

  const counts = useMemo(() => {
    const list = tailoring?.suggestions ?? [];
    return {
      all: list.length,
      accepted: list.filter((s) => s.decision === "accepted").length,
      rejected: list.filter((s) => s.decision === "rejected").length,
      pending: list.filter((s) => s.decision === "pending").length,
      blocked: list.filter((s) => s.decision !== "rejected" && s.check.verdict === "block").length,
    };
  }, [tailoring]);

  const acceptedBlocked = useMemo(
    () => (tailoring?.suggestions ?? []).some((s) => s.decision === "accepted" && s.check.verdict === "block"),
    [tailoring],
  );
  const exportReason = counts.accepted === 0 ? t.exportReasonNone : acceptedBlocked ? t.exportReasonBlocked : null;

  /** Sends one decision to the server. No optimistic update: the card changes only once the server answers. */
  const act = useCallback(
    async (sid: string, body: SuggestionAction, isUndo: boolean, { silent = false }: { silent?: boolean } = {}) => {
      setBusyId(sid);
      setCardError(null);
      try {
        const res = await api<{ tailoring: Tailoring }>(
          `/api/tailorings/${encodeURIComponent(id)}/suggestions/${encodeURIComponent(sid)}`,
          { method: "PATCH", json: body },
        );
        setTailoring(res.tailoring);
        setExportProblem(null);
        if (!silent) setAnnouncement(isUndo ? t.announce.undo : t.announce[body.action]);
        return res.tailoring;
      } catch (e) {
        const message = e instanceof ApiError ? e.message : t.actionFailed;
        setCardError({ id: sid, message });
        setAnnouncement(message);
        return null;
      } finally {
        setBusyId(null);
      }
    },
    [id],
  );

  /** Scroll to a suggestion's card and move focus to it, showing every card first if the filter hides it. */
  const goToSuggestion = useCallback(
    (sid: string, list: Suggestion[]) => {
      setHighlightId(sid);
      const s = list.find((x) => x.id === sid);
      if (s && !matchesFilter(s, filter) && !pinned.includes(sid)) setFilter("all");
      setFocusTarget(sid);
    },
    [filter, pinned, setFilter],
  );

  useEffect(() => {
    if (!focusTarget) return;
    const el = document.getElementById(`sug-${focusTarget}`);
    if (!el) return; // not rendered yet: the filter change is still landing
    setFocusTarget(null);
    requestAnimationFrame(() => {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.focus({ preventScroll: true });
    });
  });

  const onCardAct = async (s: Suggestion, body: SuggestionAction): Promise<boolean> => {
    const isUndo = s.decision !== "pending" && body.action === "edit";
    const decides = body.action === "accept" || body.action === "reject";
    // The toast announces accept and reject itself; without a Toaster mounted, toast() returns "" and the live region speaks.
    const next = await act(s.id, body, isUndo, { silent: decides });
    if (!next) return false;
    setPin((p) => (p.filter === filter ? { filter, ids: p.ids.includes(s.id) ? p.ids : [...p.ids, s.id] } : { filter, ids: [s.id] }));
    if (decides) {
      const after = next.suggestions.find((x) => x.id === s.id);
      const decided = body.action === "accept" ? "accepted" : "rejected";
      const shown = toast({
        title: t.announce[body.action],
        tone: body.action === "accept" ? "ok" : "info",
        // Re-deciding is supported: "edit" with the current wording returns the line to review (the inline Undo does the same).
        action: after
          ? {
              label: t.undoAction,
              onClick: () => {
                // Read the card as it is now: a later edit or decision must not be overwritten.
                const now = latestTailoring.current?.suggestions.find((x) => x.id === s.id);
                if (!now || now.decision !== decided) return;
                void act(s.id, { action: "edit", text: now.finalText }, true).then((res) => {
                  if (res) document.getElementById(`accept-btn-${s.id}`)?.focus();
                  else toast({ title: t.undoFailed, tone: "danger" });
                });
              },
            }
          : undefined,
      });
      if (!shown) setAnnouncement(t.announce[body.action]);
    }
    return true;
  };

  const onExport = async () => {
    if (!tailoring) return;
    setExporting(true);
    setExportProblem(null);
    setHighlightId(null);
    try {
      const { blob, filename } = await apiBlob(`/api/tailorings/${encodeURIComponent(id)}/export`, { method: "POST" });
      download(blob, filename ?? safeFilename(tailoring.title, tailoring.company));
      setAnnouncement(t.exportDone);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setExportProblem({ message: e.message, issues: e.issues });
        setAnnouncement(t.announce.exportFailed);
        // Point at the first accepted line that the server refused.
        const values = e.issues.map((i) => i.value.toLowerCase());
        const first = tailoring.suggestions.find(
          (s) =>
            s.decision === "accepted" &&
            (s.check.verdict === "block" || values.some((v) => s.finalText.toLowerCase().includes(v))),
        );
        if (first) goToSuggestion(first.id, tailoring.suggestions);
      } else {
        const message = e instanceof ApiError ? e.message : t.actionFailed;
        setExportProblem({ message, issues: [] });
        setAnnouncement(t.announce.exportFailed);
      }
    } finally {
      setExporting(false);
    }
  };

  // j/k move between cards, a/r accept or reject the focused card by pressing its
  // real button, so a disabled (blocked) Accept stays disabled here too.
  // The shell's "g then r/k" jumps must not also reject or move: ignore a/r/j/k
  // for a moment after "g".
  const lastG = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "g" || e.key === "G") lastG.current = performance.now();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  const afterG = () => performance.now() - lastG.current < 1000;
  const focusedCard = () => (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('li[id^="sug-"]') ?? null;
  // The keys act only while focus is inside the suggestion list, so a stray
  // letter elsewhere on the page does nothing (WCAG 2.1.4).
  const focusInList = () => Boolean((document.activeElement as HTMLElement | null)?.closest("[data-review-list]"));
  const moveCard = (delta: number) => {
    if (afterG() || !focusInList()) return false;
    const cards = Array.from(document.querySelectorAll<HTMLElement>(CARD_SELECTOR));
    if (cards.length === 0) return;
    const current = focusedCard();
    const at = current ? cards.indexOf(current) : -1;
    const next = at < 0 ? (delta > 0 ? 0 : cards.length - 1) : Math.min(cards.length - 1, Math.max(0, at + delta));
    cards[next].focus();
  };
  const pressInCard = (prefix: "accept-btn-" | "reject-btn-") => {
    if (afterG() || !focusInList()) return false;
    const button = focusedCard()?.querySelector<HTMLButtonElement>(`[id^="${prefix}"]`);
    if (button && !button.disabled && button.getAttribute("aria-disabled") !== "true") button.click();
  };
  useHotkeys(
    {
      j: () => moveCard(1),
      k: () => moveCard(-1),
      a: () => pressInCard("accept-btn-"),
      r: () => pressInCard("reject-btn-"),
    },
    { enabled: loaded && (tailoring?.suggestions.length ?? 0) > 0 },
  );

  if (loading) return <ReviewSkeleton />;

  if (error?.status === 404) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader overline={t.overline} title={t.notFoundTitle} description={t.notFoundBody} />
        <div className="flex flex-wrap gap-3">
          <Link href="/app/tailor" className={buttonClass("primary")}>
            {t.notFoundAction}
          </Link>
          <Link href="/app" className={buttonClass("secondary")}>
            {t.back}
          </Link>
        </div>
      </div>
    );
  }

  if (error || !tailoring) {
    return (
      <div className="flex flex-col gap-8">
        <PageHeader overline={t.overline} title={t.pageTitle} />
        <ErrorState
          title={t.errorTitle}
          description={error?.message ?? en.common.loadError}
          retryLabel={en.common.retry}
          onRetry={() => setNonce((n) => n + 1)}
          action={
            <Link href="/app" className={buttonClass("ghost")}>
              {t.back}
            </Link>
          }
        />
      </div>
    );
  }

  const { linesTotal, linesSent, rewritesReturned } = tailoring;
  const capNotices: string[] = [];
  if (typeof linesTotal === "number" && typeof linesSent === "number" && linesSent < linesTotal) {
    capNotices.push(en.tailoringCap.linesCut(linesTotal, linesSent));
  }
  if (typeof rewritesReturned === "number" && rewritesReturned > tailoring.suggestions.length) {
    capNotices.push(en.tailoringCap.rewritesCut(rewritesReturned, tailoring.suggestions.length));
  }

  const stats: [string, number][] = [
    [t.counts.accepted, counts.accepted],
    [t.counts.rejected, counts.rejected],
    [t.counts.pending, counts.pending],
    [t.counts.blocked, counts.blocked],
  ];

  const total = tailoring.suggestions.length;
  const visible = tailoring.suggestions
    .map((s, index) => ({ s, index }))
    .filter(({ s }) => matchesFilter(s, filter) || pinned.includes(s.id));
  const filterOptions = (["all", "pending", "blocked", "accepted"] as const).map((value) => ({
    value,
    label: (
      <span className="inline-flex items-baseline gap-2">
        {t.filter[value]}
        <span className="tabular text-xs text-muted">{counts[value]}</span>
      </span>
    ),
  }));

  return (
    <div className={`flex flex-col gap-8 pb-32 md:pb-0 ${clearOfBar}`}>
      <PageHeader
        breadcrumbs={
          <Breadcrumbs
            items={[
              { label: t.crumbHome, href: "/app" },
              { label: t.crumbTailor, href: "/app/tailor" },
              { label: tailoring.title },
            ]}
          />
        }
        overline={t.overline}
        title={
          <span className="line-clamp-2 wrap-anywhere" title={tailoring.title}>
            {tailoring.title}
          </span>
        }
        description={<span className="wrap-anywhere">{tailoring.company}</span>}
      />

      <Card className="flex flex-col gap-6">
        {/* Two by two on phones, one row from sm: StatGroup's auto-fit would stack all four at 360px. */}
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {stats.map(([label, n]) => (
            <Stat key={label} label={label} value={n} />
          ))}
        </div>
        <p id="export-note" className="border-t border-line pt-4 text-sm text-pretty text-muted">
          {t.exportNote}
        </p>
      </Card>

      {capNotices.length > 0 ? (
        <Notice tone="info" role="status">
          {capNotices.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </Notice>
      ) : null}

      <ReviewActionBar
        reviewed={counts.accepted + counts.rejected}
        total={total}
        exportReason={exportReason}
        exporting={exporting}
        onExport={onExport}
      />

      {exportProblem ? (
        <Notice tone="danger" role="alert" title={t.exportBlockedTitle}>
          <p>{exportProblem.message}</p>
          {exportProblem.issues.length > 0 ? (
            <>
              <p className="mt-1">{t.exportBlockedBody}</p>
              {groupIssues(exportProblem.issues, tailoring.suggestions).map((group) =>
                group.sid ? (
                  <div key={group.sid} className="mt-3 flex flex-col gap-1" data-testid="export-blocked-line">
                    <p className="font-medium wrap-anywhere">
                      {t.exportBlockedLine(lineNumber(tailoring.suggestions, group.sid))}
                      {group.line ? <span className="font-normal">{`: ${group.line}`}</span> : null}
                    </p>
                    <p>
                      {t.exportBlockedWords} <strong>{group.issues.map((i) => i.value).join(", ")}</strong>
                    </p>
                    <div>
                      <Button
                        variant="link"
                        size="sm"
                        className="-ms-1"
                        onClick={() => goToSuggestion(group.sid as string, tailoring.suggestions)}
                      >
                        {t.exportBlockedGo}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div key="general" className="mt-3">
                    <p className="font-medium">{t.exportBlockedGeneral}</p>
                    <ul className="list-disc ps-5">
                      {group.issues.map((i) => (
                        <li key={`${i.kind}-${i.value}`}>{i.message}</li>
                      ))}
                    </ul>
                  </div>
                ),
              )}
            </>
          ) : null}
        </Notice>
      ) : null}

      <section aria-labelledby="suggestions-title" className="flex flex-col gap-6">
        <div className="flex flex-col gap-4">
          <h2 id="suggestions-title" className="font-serif text-2xl font-semibold text-balance text-ink">
            {t.listTitle}
            <span className="tabular ms-3 font-sans text-base font-normal text-muted">{t.reviewCount(total)}</span>
          </h2>
          {total > 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              <SegmentedControl
                legend={t.filterLegend}
                hideLegend
                name="review-filter"
                options={filterOptions}
                value={filter}
                onChange={(v) => setFilter(v as ReviewFilter)}
              />
              <ShortcutsHint />
            </div>
          ) : null}
        </div>

        {total === 0 ? (
          <EmptyState
            headingLevel={3}
            icon={<SparkleIcon className="size-6" />}
            title={t.emptyTitle}
            description={t.emptyBody}
            action={
              <Link href="/app/tailor" className={buttonClass("primary")}>
                {t.emptyAction}
              </Link>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            headingLevel={3}
            title={t.filterEmptyTitle}
            description={t.filterEmptyBody}
            action={
              <Button variant="secondary" onClick={() => setFilter("all")}>
                {t.filterShowAll}
              </Button>
            }
          />
        ) : (
          <ul data-review-list="" className="flex flex-col gap-4">
            {visible.map(({ s, index }) => (
              <SuggestionCard
                key={s.id}
                suggestion={s}
                index={index}
                total={total}
                busy={busyId === s.id}
                error={cardError?.id === s.id ? cardError.message : null}
                highlight={highlightId === s.id}
                onAct={(body) => onCardAct(s, body)}
              />
            ))}
          </ul>
        )}
      </section>

      <details className="group rounded-lg border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 font-semibold text-ink sm:px-6 [&::-webkit-details-marker]:hidden">
          <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 text-muted transition-transform duration-(--dur-2) ease-(--ease-out) group-open:rotate-180" />
          {t.jdToggle}
        </summary>
        <div className="border-t border-line px-4 pt-4 pb-6 sm:px-6">
          <h2 className="font-serif text-xl font-semibold text-ink">{t.jdTitle}</h2>
          <p className="mt-3 max-w-prose whitespace-pre-wrap text-pretty text-muted wrap-anywhere">{tailoring.jdText}</p>
        </div>
      </details>

      {/* Last on the page: coverage arrives after the first paint, so it never pushes anything down. */}
      {coverage ? <KeywordCoverage coverage={coverage} /> : null}

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
