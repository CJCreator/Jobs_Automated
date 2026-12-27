"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { confirmationCounts } from "@/lib/facts.mjs";
import { formatDate } from "@/lib/client/format";
import { useLlmKey } from "@/lib/client/llm-key";
import type { FactsResponse, TailoringListItem } from "@/lib/client/types";
import { useApi } from "@/lib/client/use-api";
import { EmptyState, ErrorState } from "@/components/ui/feedback";
import { CheckIcon, SparkleIcon } from "@/components/ui/icons";
import { Stepper, type StepItem, type StepStatus } from "@/components/ui/navigation";
import { Badge, Button, buttonClass, Card, ErrorBlock, Notice } from "@/components/ui/primitives";
import { HomeBodySkeleton, TailoringListSkeleton } from "@/components/page-skeleton";
import { SegmentCard } from "@/components/segment-card";
import { en } from "@/i18n/en";

const t = en.app.home;
const e = en.erasure;

/** DELETE answers 204 with no body, which the shared api() helper cannot read, so this calls fetch. */
async function deleteTailoring(id: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api/tailorings/${encodeURIComponent(id)}`, { method: "DELETE", credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new Error(e.failed);
  }
  // 404: already gone (deleted in another tab), which is what was wanted.
  if (!res.ok && res.status !== 404) throw new Error(e.failed);
}

function DeleteTailoring({ item, onDeleted }: { item: TailoringListItem; onDeleted: (title: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = item.title || t.untitled;
  const leadId = useId();
  // Button takes no ref, so each is wrapped and its button found inside.
  const trigger = useRef<HTMLSpanElement>(null);
  const keep = useRef<HTMLSpanElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (confirming) keep.current?.querySelector("button")?.focus();
    else if (cancelled.current) {
      cancelled.current = false;
      trigger.current?.querySelector("button")?.focus();
    }
  }, [confirming]);

  const cancel = () => {
    cancelled.current = true;
    setConfirming(false);
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteTailoring(item.id);
      onDeleted(title);
    } catch (err) {
      setError(err instanceof Error ? err.message : e.failed);
      setBusy(false);
    }
  };

  // `relative` lifts the controls above the card's stretched link.
  return (
    <div className="relative flex flex-col gap-2">
      {confirming ? (
        <div role="group" aria-labelledby={leadId} className="flex flex-col gap-3 rounded-md border border-danger bg-danger-soft p-3">
          <p id={leadId} className="max-w-[60ch] text-sm text-ink">
            {e.confirmLead(title)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" size="sm" onClick={confirm} loading={busy}>
              {busy ? e.deleting : e.confirmYes}
            </Button>
            <span ref={keep}>
              <Button variant="secondary" size="sm" onClick={cancel} disabled={busy}>
                {e.confirmNo}
              </Button>
            </span>
          </div>
        </div>
      ) : (
        <span ref={trigger} className="inline-block self-start">
          <Button variant="ghost" size="sm" aria-label={e.deleteLabel(title)} onClick={() => setConfirming(true)} className="-ms-3 text-muted">
            {e.delete}
          </Button>
        </span>
      )}
      <div role="status" aria-live="polite">
        {error ? <Notice tone="danger">{error}</Notice> : null}
      </div>
    </div>
  );
}

/** One tailored resume: the job title is a link stretched over the whole card. */
function TailoringCard({ item, onDeleted }: { item: TailoringListItem; onDeleted: (title: string) => void }) {
  const title = item.title || t.untitled;
  return (
    <li className="flex">
      <Card variant="interactive" className="flex flex-1 flex-col gap-2">
        <h3 className="font-serif text-lg font-semibold text-ink">
          <Link
            href={`/app/tailor/${item.id}`}
            title={title}
            className="block rounded-xs underline-offset-4 after:absolute after:inset-0 after:rounded-lg hover:text-brand hover:underline"
          >
            <span className="line-clamp-2 break-words">{title}</span>
          </Link>
        </h3>
        {item.company ? (
          <p className="truncate text-sm text-ink" title={item.company}>
            {item.company}
          </p>
        ) : null}
        <p className="text-sm text-muted">
          <time dateTime={item.createdAt} className="tabular">
            {t.createdOn(formatDate(item.createdAt))}
          </time>
        </p>
        <p className="mt-1 flex flex-wrap gap-2">
          <Badge tone={item.accepted > 0 ? "ok" : "neutral"} className="tabular">
            {t.acceptedCount(item.accepted)}
          </Badge>
          <Badge tone={item.pending > 0 ? "warn" : "neutral"} className="tabular">
            {t.pendingCount(item.pending)}
          </Badge>
        </p>
        <div className="mt-auto pt-2">
          <DeleteTailoring item={item} onDeleted={onDeleted} />
        </div>
      </Card>
    </li>
  );
}

/** Shown in place of the stepper once every setup step is done. */
function AllSet() {
  return (
    <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
      {/* A small peak at the end: the tick tile settles in with a gentle spring. */}
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-md border border-ok bg-ok-soft text-ok transition-[opacity,scale] duration-(--dur-3) ease-(--ease-spring) starting:opacity-0 motion-safe:starting:scale-75 [&>svg]:size-6"
      >
        <CheckIcon />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-serif text-xl font-semibold text-ink">{t.allSetTitle}</h2>
        <p className="mt-1 max-w-[60ch] text-muted">{t.allSetBody}</p>
      </div>
      <Link href="/app/tailor" className={buttonClass("primary", "md", "self-start sm:self-center")}>
        <SparkleIcon />
        {t.goTailor}
      </Link>
    </Card>
  );
}

export function HomeView() {
  const { llm, ready } = useLlmKey();
  const facts = useApi<FactsResponse>("/api/facts");
  const list = useApi<{ items: TailoringListItem[] }>("/api/tailorings");

  // Settled once both first loads have answered (data or error). Later
  // reloads keep what is on screen rather than going back to placeholders.
  const factsSettled = facts.data !== null || facts.error !== null;
  const listSettled = list.data !== null || list.error !== null;
  const [settledOnce, setSettledOnce] = useState(false);
  if (!settledOnce && factsSettled && listSettled) setSettledOnce(true);
  const settled = settledOnce || (factsSettled && listSettled);

  const counts = facts.data ? (facts.data.counts ?? confirmationCounts(facts.data.facts)) : null;
  const hasResume = counts ? counts.total > 0 : false;
  const factsDone = counts ? counts.total > 0 && counts.confirmed > 0 : false;
  const keyDone = ready && Boolean(llm);
  const tailorDone = Boolean(list.data && list.data.items.length > 0);
  const allDone = keyDone && factsDone && tailorDone;

  const listHeading = useRef<HTMLHeadingElement>(null);
  const [deletedTitle, setDeletedTitle] = useState<{ title: string; n: number } | null>(null);
  const afterDelete = (title: string) => {
    setDeletedTitle((d) => ({ title, n: (d?.n ?? 0) + 1 }));
    list.reload();
    // The row that had focus is gone; the list heading is the next stable place.
    listHeading.current?.focus();
  };

  // Every row keeps one action in every state, so a row's height does not
  // change when its status does (no layout shift as the data arrives).
  const done = [keyDone, factsDone, tailorDone];
  const firstOpen = done.indexOf(false);
  const status = (i: number): StepStatus => (done[i] ? "done" : i === firstOpen ? "current" : "upcoming");
  const variant = (i: number) => (i === firstOpen ? "primary" : "secondary");

  const steps: StepItem[] = [
    {
      id: "key",
      status: status(0),
      label: keyDone ? t.stepKeyDone : t.stepKey,
      description: t.stepKeyBody,
      action: (
        <Link href="/app/key" className={buttonClass(variant(0), "sm")}>
          {keyDone ? t.manageKey : t.goKey}
        </Link>
      ),
    },
    {
      id: "facts",
      status: status(1),
      label: t.stepFacts,
      // Inside the Stepper's <p>: phrasing content only. One line in every state.
      description: !factsSettled ? (
        <>
          <span className="sr-only">{en.common.loading}</span>
          <span aria-hidden="true" className="skeleton inline-block w-40 max-w-full align-top">
            {"\u00a0"}
          </span>
        </>
      ) : facts.error && !facts.data ? (
        <span className="text-danger">{t.factsLoadError}</span>
      ) : hasResume && counts ? (
        <span role="status" className="tabular">
          {t.stepFactsCount(counts.confirmed, counts.total)}
        </span>
      ) : (
        t.stepFactsNone
      ),
      action: (
        <>
          <Link href="/app/resume" className={buttonClass(variant(1), "sm")}>
            {t.goResume}
          </Link>
          {facts.error && !facts.data ? (
            <Button variant="secondary" size="sm" onClick={facts.reload} loading={facts.loading}>
              {en.common.retry}
            </Button>
          ) : null}
        </>
      ),
    },
    {
      id: "tailor",
      status: status(2),
      label: t.stepTailor,
      description: t.stepTailorBody,
      action: (
        <Link href="/app/tailor" className={buttonClass(variant(2), "sm")}>
          {t.goTailor}
        </Link>
      ),
    },
  ];

  const items = list.data?.items ?? [];

  return (
    <div className="flex flex-col gap-10 md:gap-12">
      {/*
        With a key in memory the setup card may collapse to "All set", so it
        waits for the data behind one placeholder. Without one (always so on a
        fresh page load) the stepper is final from the first paint.
      */}
      {keyDone && !settled ? (
        <HomeBodySkeleton key="placeholder" />
      ) : (
        <div key="loaded" className="flex flex-col gap-10 md:gap-12">
          {settled && allDone ? (
            <AllSet />
          ) : (
            <section aria-labelledby="progress-title">
              <Card className="flex flex-col gap-6">
                <h2 id="progress-title" className="font-serif text-2xl font-semibold text-balance text-ink">
                  {t.setupTitle}
                </h2>
                <Stepper steps={steps} label={t.progressLabel} />
              </Card>
            </section>
          )}

          <section aria-labelledby="tailored-title" className="flex flex-col gap-6">
            {/* One block, so the empty live region adds no gap. */}
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                <h2
                  id="tailored-title"
                  ref={listHeading}
                  tabIndex={-1}
                  className="rounded-xs font-serif text-2xl font-semibold text-balance text-ink"
                >
                  {t.listTitle}
                </h2>
                {items.length > 0 ? <p className="tabular text-sm text-muted">{t.listCount(items.length)}</p> : null}
              </div>
              <div role="status" aria-live="polite">
                {deletedTitle !== null ? (
                  <p key={deletedTitle.n} className="mt-2 text-muted">
                    {e.deletedStatus(deletedTitle.title)}
                  </p>
                ) : null}
              </div>
            </div>
            {list.data ? (
              items.length > 0 ? (
                <div className="@container">
                  <ul className="grid gap-4 @lg:grid-cols-2">
                    {items.map((item) => (
                      <TailoringCard key={item.id} item={item} onDeleted={afterDelete} />
                    ))}
                  </ul>
                </div>
              ) : (
                <EmptyState
                  headingLevel={3}
                  icon={<SparkleIcon className="size-6" />}
                  title={t.listEmptyTitle}
                  description={t.listEmptyBody}
                  action={
                    <Link href="/app/tailor" className={buttonClass(keyDone && factsDone ? "primary" : "secondary")}>
                      {t.goTailor}
                    </Link>
                  }
                />
              )
            ) : list.error ? (
              <ErrorState
                title={en.common.loadError}
                retryLabel={en.common.retry}
                onRetry={list.reload}
              />
            ) : (
              <div role="status" aria-busy="true">
                <span className="sr-only">{en.common.loading}</span>
                <TailoringListSkeleton />
              </div>
            )}
            {list.data && list.error ? (
              <ErrorBlock message={en.common.loadError} retryLabel={en.common.retry} onRetry={list.reload} />
            ) : null}
          </section>
        </div>
      )}

      {/* Optional, so it comes last; shown only once the content above has settled, so it never pushes anything down. */}
      <div hidden={!settled}>
        <SegmentCard />
      </div>
    </div>
  );
}
