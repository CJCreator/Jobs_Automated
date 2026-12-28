"use client";

import { useEffect, useRef, useState } from "react";
import type { Bullet, Education, Extra, Facts, Job, Skill, Source } from "@/lib/client/types";
import { ConfirmBox, FactItem, FactSection, RemoveButton, snippet } from "@/components/resume/fact-parts";
import { cn } from "@/components/ui/cn";
import { PlusIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/feedback";
import { Button, Field, Input, Textarea } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.app.resume;
const newId = () => globalThis.crypto.randomUUID();
const today = () => new Date().toISOString().slice(0, 10);
// Advisory only: it never blocks saving, it just says what looks wrong.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  facts: Facts;
  /** Changes when the facts are replaced from the server; pending Undo offers then lapse. */
  generation: number;
  onChange: (next: Facts) => void;
  announce: (message: string) => void;
}

type Counted = { confirmed: boolean };
const tally = (items: Counted[]) => ({ confirmed: items.filter((i) => i.confirmed).length, total: items.length });

/** Put `item` back at `index`, unless an item with its id is already there. */
function reinsert<T extends { id: string }>(list: T[], item: T, index: number): T[] {
  if (list.some((x) => x.id === item.id)) return list;
  const next = list.slice();
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

// Textareas grow with their text (long facts wrap in full, never clipped).
const growing = "field-sizing-content";

export function FactEditor({ facts, generation, onChange, announce }: Props) {
  const { toast, dismiss } = useToast();
  const focusId = useRef<string | null>(null);
  useEffect(() => {
    if (focusId.current) {
      document.getElementById(focusId.current)?.focus();
      focusId.current = null;
    }
  }, [facts]);

  // The latest facts, for an Undo that runs after later edits: it re-inserts the
  // removed item into the facts as they are then, never restores a snapshot.
  const latest = useRef(facts);
  useEffect(() => {
    latest.current = facts;
  }, [facts]);

  // Removal toasts still on screen. When the facts are replaced (an upload or a
  // reload) their Undo would re-insert into facts they never belonged to: close them.
  const undoToasts = useRef(new Set<string>());
  const currentGeneration = useRef(generation);
  useEffect(() => {
    if (currentGeneration.current === generation) return;
    currentGeneration.current = generation;
    for (const id of undoToasts.current) dismiss(id);
    undoToasts.current.clear();
  }, [generation, dismiss]);

  const [emailTouched, setEmailTouched] = useState(false);
  const emailInvalid = emailTouched && facts.contact.email.trim() !== "" && !EMAIL.test(facts.contact.email.trim());

  const set = (patch: Partial<Facts>) => onChange({ ...facts, ...patch });

  /**
   * Offer to put a removed item back. Removal is local until Save, so Undo is safe.
   * `restore` returns null when what the item belonged to (its job) is gone.
   */
  const offerUndo = (what: string, restore: (current: Facts) => Facts | null, focus: string) => {
    const offeredIn = generation;
    const id = toast({
      title: t.removedToast,
      description: what ? `${snippet(what)} ${t.removedNote}` : t.removedNote,
      action: {
        label: en.common.undo,
        onClick: () => {
          undoToasts.current.delete(id);
          const next = offeredIn === currentGeneration.current ? restore(latest.current) : null;
          if (!next) {
            announce(t.notRestored);
            return;
          }
          focusId.current = focus;
          onChange(next);
          announce(t.restored);
        },
      },
    });
    if (id) undoToasts.current.add(id);
  };

  /* ----- contact ----- */
  const setContact = (patch: Partial<Facts["contact"]>) => set({ contact: { ...facts.contact, ...patch } });

  /* ----- experience ----- */
  const setJob = (id: string, patch: Partial<Job>) =>
    set({ experience: facts.experience.map((j) => (j.id === id ? { ...j, ...patch } : j)) });
  const editJob = (id: string, patch: Partial<Job>) => setJob(id, { ...patch, source: "user" });
  const setBullet = (jobId: string, bid: string, patch: Partial<Bullet>) =>
    set({
      experience: facts.experience.map((j) =>
        j.id === jobId ? { ...j, bullets: j.bullets.map((b) => (b.id === bid ? { ...b, ...patch } : b)) } : j,
      ),
    });
  const addJob = () => {
    const id = newId();
    focusId.current = `job-${id}-company`;
    set({
      experience: [
        ...facts.experience,
        { id, company: "", title: "", location: "", start: "", end: "", confirmed: false, source: "user", bullets: [] },
      ],
    });
  };
  const addBullet = (jobId: string) => {
    const id = newId();
    focusId.current = `bullet-${id}`;
    set({
      experience: facts.experience.map((j) =>
        j.id === jobId ? { ...j, bullets: [...j.bullets, { id, text: "", confirmed: false, source: "user" }] } : j,
      ),
    });
  };
  const removeBullet = (job: Job, b: Bullet) => {
    const index = job.bullets.findIndex((x) => x.id === b.id);
    focusId.current = `add-bullet-${job.id}`;
    setJob(job.id, { bullets: job.bullets.filter((x) => x.id !== b.id) });
    offerUndo(
      b.text,
      (cur) =>
        cur.experience.some((j) => j.id === job.id)
          ? {
              ...cur,
              experience: cur.experience.map((j) => (j.id === job.id ? { ...j, bullets: reinsert(j.bullets, b, index) } : j)),
            }
          : null,
      `bullet-${b.id}`,
    );
  };
  const removeJob = (job: Job) => {
    const index = facts.experience.findIndex((j) => j.id === job.id);
    focusId.current = "add-job";
    set({ experience: facts.experience.filter((j) => j.id !== job.id) });
    offerUndo(
      [job.title, job.company].filter(Boolean).join(", "),
      (cur) => ({ ...cur, experience: reinsert(cur.experience, job, index) }),
      `job-${job.id}-company`,
    );
  };

  /* ----- education ----- */
  const setEdu = (id: string, patch: Partial<Education>) =>
    set({ education: facts.education.map((e) => (e.id === id ? { ...e, ...patch, source: "user" } : e)) });
  const addEdu = () => {
    const id = newId();
    focusId.current = `edu-${id}-school`;
    set({ education: [...facts.education, { id, school: "", degree: "", field: "", year: "", confirmed: false, source: "user" }] });
  };
  const removeEdu = (e: Education) => {
    const index = facts.education.findIndex((x) => x.id === e.id);
    focusId.current = "add-edu";
    set({ education: facts.education.filter((x) => x.id !== e.id) });
    offerUndo(e.school, (cur) => ({ ...cur, education: reinsert(cur.education, e, index) }), `edu-${e.id}-school`);
  };

  /* ----- skills ----- */
  const setSkill = (id: string, patch: Partial<Skill>) =>
    set({ skills: facts.skills.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const addSkill = () => {
    const id = newId();
    focusId.current = `skill-${id}`;
    set({ skills: [...facts.skills, { id, name: "", confirmed: false, source: "user" }] });
  };
  const removeSkill = (k: Skill) => {
    const index = facts.skills.findIndex((x) => x.id === k.id);
    focusId.current = "add-skill";
    set({ skills: facts.skills.filter((x) => x.id !== k.id) });
    offerUndo(k.name, (cur) => ({ ...cur, skills: reinsert(cur.skills, k, index) }), `skill-${k.id}`);
  };

  /* ----- extras ----- */
  const setExtra = (id: string, patch: Partial<Extra>) =>
    set({ extras: facts.extras.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const addExtra = () => {
    const id = newId();
    focusId.current = `extra-${id}`;
    set({ extras: [...facts.extras, { id, text: "", confirmed: false, source: "user", statedAt: today() }] });
  };
  const removeExtra = (x: Extra) => {
    const index = facts.extras.findIndex((y) => y.id === x.id);
    focusId.current = "add-extra";
    set({ extras: facts.extras.filter((y) => y.id !== x.id) });
    offerUndo(x.text, (cur) => ({ ...cur, extras: reinsert(cur.extras, x, index) }), `extra-${x.id}`);
  };

  /* ----- can't confirm ----- */
  const removeClaim = (claim: string) => {
    const index = facts.cannotConfirm.indexOf(claim);
    focusId.current = "sec-cannot-title";
    set({ cannotConfirm: facts.cannotConfirm.filter((c) => c !== claim) });
    offerUndo(
      claim,
      (cur) => {
        if (cur.cannotConfirm.includes(claim)) return cur;
        const next = cur.cannotConfirm.slice();
        next.splice(Math.min(index, next.length), 0, claim);
        return { ...cur, cannotConfirm: next };
      },
      "sec-cannot-title",
    );
  };

  // "Confirm all" never confirms an item the upload does not contain.
  const bulk = <T extends { confirmed: boolean; source?: Source }>(item: T): T =>
    item.source === "model" ? item : { ...item, confirmed: true };
  const skippedIn = (items: { confirmed: boolean; source?: Source }[]) =>
    items.filter((i) => i.source === "model" && !i.confirmed).length;
  const confirmAll = (section: string, patch: Partial<Facts>, skipped = 0) => {
    set(patch);
    announce(skipped > 0 ? t.confirmAllSkipped(section, skipped) : t.confirmAllDone(section));
  };

  const s = t.sections;

  // Per-section progress, counted the same way as the page total (lib/facts.mjs confirmationCounts).
  const contactCounted = Boolean(facts.contact.name || facts.contact.email);
  const progress = {
    contact: tally(contactCounted ? [facts.contact] : []),
    summary: tally(facts.summary.text ? [facts.summary] : []),
    experience: tally([...facts.experience, ...facts.experience.flatMap((j) => j.bullets)]),
    education: tally(facts.education),
    skills: tally(facts.skills),
    extras: tally(facts.extras),
  };

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* Contact */}
      <FactSection
        id="sec-contact"
        title={s.contact}
        progress={progress.contact}
        onConfirmAll={() => confirmAll(s.contact, { contact: { ...facts.contact, confirmed: true } })}
      >
        <FactItem
          confirmed={facts.contact.confirmed}
          footer={
            <ConfirmBox id="contact-confirmed" checked={facts.contact.confirmed} what={s.contact} onChange={(v) => setContact({ confirmed: v })} />
          }
        >
          <div className="grid gap-4 @lg:grid-cols-2">
            <Field id="contact-name" label={t.fields.name}>
              {(f) => <Input id={f.id} autoComplete="off" value={facts.contact.name} onChange={(e) => setContact({ name: e.target.value })} />}
            </Field>
            <Field id="contact-email" label={t.fields.email} error={emailInvalid ? t.errEmail : undefined}>
              {(f) => (
                <Input
                  id={f.id}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby={f.describedBy}
                  aria-invalid={f.invalid || undefined}
                  value={facts.contact.email}
                  onBlur={() => setEmailTouched(true)}
                  onChange={(e) => setContact({ email: e.target.value })}
                />
              )}
            </Field>
            <Field id="contact-phone" label={t.fields.phone}>
              {(f) => (
                <Input
                  id={f.id}
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  value={facts.contact.phone}
                  onChange={(e) => setContact({ phone: e.target.value })}
                />
              )}
            </Field>
            <Field id="contact-location" label={t.fields.location}>
              {(f) => <Input id={f.id} autoComplete="off" value={facts.contact.location} onChange={(e) => setContact({ location: e.target.value })} />}
            </Field>
          </div>
          <Field id="contact-links" label={t.fields.links}>
            {(f) => (
              <Textarea
                id={f.id}
                rows={3}
                spellCheck={false}
                className={growing}
                value={facts.contact.links.join("\n")}
                onChange={(e) => setContact({ links: e.target.value.split("\n") })}
              />
            )}
          </Field>
        </FactItem>
      </FactSection>

      {/* Summary */}
      <FactSection
        id="sec-summary"
        title={s.summary}
        progress={progress.summary}
        onConfirmAll={() => confirmAll(s.summary, { summary: bulk(facts.summary) }, skippedIn([facts.summary]))}
      >
        <FactItem
          confirmed={facts.summary.confirmed}
          source={facts.summary.source}
          footer={
            <ConfirmBox
              id="summary-confirmed"
              checked={facts.summary.confirmed}
              what={s.summary}
              onChange={(v) => set({ summary: { ...facts.summary, confirmed: v } })}
            />
          }
        >
          <Field id="summary-text" label={t.fields.summary}>
            {(f) => (
              <Textarea
                id={f.id}
                rows={5}
                className={growing}
                value={facts.summary.text}
                onChange={(e) => set({ summary: { ...facts.summary, text: e.target.value, source: "user" } })}
              />
            )}
          </Field>
        </FactItem>
      </FactSection>

      {/* Experience: each role, then its bullets */}
      <FactSection
        id="sec-experience"
        title={s.experience}
        progress={progress.experience}
        onConfirmAll={() =>
          confirmAll(
            s.experience,
            { experience: facts.experience.map((j) => ({ ...bulk(j), bullets: j.bullets.map(bulk) })) },
            skippedIn(facts.experience) + skippedIn(facts.experience.flatMap((j) => j.bullets)),
          )
        }
      >
        <div className="space-y-6">
          {facts.experience.map((job, ji) => {
            const named = [job.title, job.company].filter(Boolean).join(", ");
            return (
              <FactItem
                key={job.id}
                confirmed={job.confirmed}
                source={job.source}
                heading={
                  <>
                    <p className="mb-1 text-overline text-muted">{t.jobHeading(ji + 1)}</p>
                    <h3 className={cn("font-serif text-xl font-semibold text-balance", named ? "text-ink" : "text-muted")}>{named || t.unnamed}</h3>
                  </>
                }
                footer={
                  <RemoveButton onClick={() => removeJob(job)}>
                    {t.removeJob}
                    <span className="sr-only">{`: ${job.title} ${job.company}`}</span>
                  </RemoveButton>
                }
              >
                <div className="grid gap-4 @lg:grid-cols-2">
                  <Field id={`job-${job.id}-company`} label={t.fields.company}>
                    {(f) => <Input id={f.id} autoComplete="off" value={job.company} onChange={(e) => editJob(job.id, { company: e.target.value })} />}
                  </Field>
                  <Field id={`job-${job.id}-title`} label={t.fields.title}>
                    {(f) => <Input id={f.id} autoComplete="off" value={job.title} onChange={(e) => editJob(job.id, { title: e.target.value })} />}
                  </Field>
                  <Field id={`job-${job.id}-location`} label={t.fields.jobLocation}>
                    {(f) => <Input id={f.id} autoComplete="off" value={job.location} onChange={(e) => editJob(job.id, { location: e.target.value })} />}
                  </Field>
                  <div className="grid grid-cols-2 gap-4">
                    <Field id={`job-${job.id}-start`} label={t.fields.start}>
                      {(f) => (
                        <Input id={f.id} autoComplete="off" className="tabular" value={job.start} onChange={(e) => editJob(job.id, { start: e.target.value })} />
                      )}
                    </Field>
                    <Field id={`job-${job.id}-end`} label={t.fields.end}>
                      {(f) => (
                        <Input id={f.id} autoComplete="off" className="tabular" value={job.end} onChange={(e) => editJob(job.id, { end: e.target.value })} />
                      )}
                    </Field>
                  </div>
                </div>
                <ConfirmBox
                  id={`job-${job.id}-confirmed`}
                  checked={job.confirmed}
                  what={`${job.title || t.fields.title}, ${job.company || t.fields.company}`}
                  onChange={(v) => setJob(job.id, { confirmed: v })}
                />

                <div className="space-y-4 border-t border-line pt-4">
                  <h4 className="text-overline text-muted">
                    {t.bulletsHeading}
                    {job.bullets.length > 0 ? (
                      <span className="tabular">{` · ${t.progressShort(job.bullets.filter((b) => b.confirmed).length, job.bullets.length)}`}</span>
                    ) : null}
                  </h4>
                  {job.bullets.length === 0 ? <p className="text-muted">{t.noBullets}</p> : null}
                  <ul className="space-y-4">
                    {job.bullets.map((b) => (
                      <li key={b.id}>
                        <FactItem
                          confirmed={b.confirmed}
                          source={b.source}
                          className="shadow-none"
                          footer={
                            <>
                              <ConfirmBox
                                id={`bullet-${b.id}-confirmed`}
                                checked={b.confirmed}
                                what={snippet(b.text)}
                                onChange={(v) => setBullet(job.id, b.id, { confirmed: v })}
                              />
                              <RemoveButton onClick={() => removeBullet(job, b)}>
                                {t.removeBullet}
                                <span className="sr-only">{`: ${snippet(b.text)}`}</span>
                              </RemoveButton>
                            </>
                          }
                        >
                          <Field id={`bullet-${b.id}`} label={t.fields.bullet}>
                            {(f) => (
                              <Textarea
                                id={f.id}
                                rows={3}
                                className={growing}
                                value={b.text}
                                onChange={(e) => setBullet(job.id, b.id, { text: e.target.value, source: "user" })}
                              />
                            )}
                          </Field>
                        </FactItem>
                      </li>
                    ))}
                  </ul>
                  <Button id={`add-bullet-${job.id}`} variant="secondary" size="sm" onClick={() => addBullet(job.id)}>
                    <PlusIcon />
                    {t.addBullet}
                  </Button>
                </div>
              </FactItem>
            );
          })}
        </div>
        <Button id="add-job" variant="secondary" onClick={addJob}>
          <PlusIcon />
          {t.addJob}
        </Button>
      </FactSection>

      {/* Education */}
      <FactSection
        id="sec-education"
        title={s.education}
        progress={progress.education}
        onConfirmAll={() => confirmAll(s.education, { education: facts.education.map(bulk) }, skippedIn(facts.education))}
      >
        <div className="space-y-4">
          {facts.education.map((e, i) => (
            <FactItem
              key={e.id}
              confirmed={e.confirmed}
              source={e.source}
              heading={
                <>
                  <p className="mb-1 text-overline text-muted">{t.eduHeading(i + 1)}</p>
                  <h3 className={cn("font-serif text-xl font-semibold text-balance", e.degree || e.school ? "text-ink" : "text-muted")}>
                    {[e.degree, e.school].filter(Boolean).join(", ") || t.unnamed}
                  </h3>
                </>
              }
              footer={
                <>
                  <ConfirmBox
                    id={`edu-${e.id}-confirmed`}
                    checked={e.confirmed}
                    what={e.school || t.fields.school}
                    onChange={(v) => set({ education: facts.education.map((x) => (x.id === e.id ? { ...x, confirmed: v } : x)) })}
                  />
                  <RemoveButton onClick={() => removeEdu(e)}>
                    {t.removeEducation}
                    <span className="sr-only">{`: ${e.school}`}</span>
                  </RemoveButton>
                </>
              }
            >
              <div className="grid gap-4 @lg:grid-cols-2">
                <Field id={`edu-${e.id}-school`} label={t.fields.school}>
                  {(f) => <Input id={f.id} autoComplete="off" value={e.school} onChange={(ev) => setEdu(e.id, { school: ev.target.value })} />}
                </Field>
                <Field id={`edu-${e.id}-degree`} label={t.fields.degree}>
                  {(f) => <Input id={f.id} autoComplete="off" value={e.degree} onChange={(ev) => setEdu(e.id, { degree: ev.target.value })} />}
                </Field>
                <Field id={`edu-${e.id}-field`} label={t.fields.field}>
                  {(f) => <Input id={f.id} autoComplete="off" value={e.field} onChange={(ev) => setEdu(e.id, { field: ev.target.value })} />}
                </Field>
                <Field id={`edu-${e.id}-year`} label={t.fields.year}>
                  {(f) => (
                    <Input
                      id={f.id}
                      autoComplete="off"
                      inputMode="numeric"
                      className="tabular"
                      value={e.year}
                      onChange={(ev) => setEdu(e.id, { year: ev.target.value })}
                    />
                  )}
                </Field>
              </div>
            </FactItem>
          ))}
        </div>
        <Button id="add-edu" variant="secondary" onClick={addEdu}>
          <PlusIcon />
          {t.addEducation}
        </Button>
      </FactSection>

      {/* Skills */}
      <FactSection
        id="sec-skills"
        title={s.skills}
        progress={progress.skills}
        onConfirmAll={() => confirmAll(s.skills, { skills: facts.skills.map(bulk) }, skippedIn(facts.skills))}
      >
        {facts.skills.length === 0 ? <p className="text-muted">{t.noSkills}</p> : null}
        <ul className="grid gap-4 @2xl:grid-cols-2">
          {facts.skills.map((k) => (
            <li key={k.id}>
              <FactItem
                confirmed={k.confirmed}
                label={false}
                source={k.source}
                className="h-full"
                footer={
                  <>
                    <ConfirmBox id={`skill-${k.id}-confirmed`} checked={k.confirmed} what={k.name} onChange={(v) => setSkill(k.id, { confirmed: v })} />
                    <RemoveButton onClick={() => removeSkill(k)}>
                      {en.common.remove}
                      <span className="sr-only">{` ${t.fields.skill}: ${k.name}`}</span>
                    </RemoveButton>
                  </>
                }
              >
                <Field id={`skill-${k.id}`} label={t.fields.skill}>
                  {(f) => <Input id={f.id} autoComplete="off" value={k.name} onChange={(e) => setSkill(k.id, { name: e.target.value, source: "user" })} />}
                </Field>
              </FactItem>
            </li>
          ))}
        </ul>
        <Button id="add-skill" variant="secondary" onClick={addSkill}>
          <PlusIcon />
          {t.addSkill}
        </Button>
      </FactSection>

      {/* Additional facts */}
      <FactSection
        id="sec-extras"
        title={s.extras}
        progress={progress.extras}
        onConfirmAll={() => confirmAll(s.extras, { extras: facts.extras.map((x) => ({ ...x, confirmed: true })) })}
      >
        {facts.extras.length === 0 ? <p className="max-w-[65ch] text-muted">{t.noExtras}</p> : null}
        <ul className="space-y-4">
          {facts.extras.map((x) => (
            <li key={x.id}>
              <FactItem
                confirmed={x.confirmed}
                footer={
                  <>
                    <ConfirmBox id={`extra-${x.id}-confirmed`} checked={x.confirmed} what={snippet(x.text)} onChange={(v) => setExtra(x.id, { confirmed: v })} />
                    <RemoveButton onClick={() => removeExtra(x)}>
                      {t.removeExtra}
                      <span className="sr-only">{`: ${snippet(x.text)}`}</span>
                    </RemoveButton>
                  </>
                }
              >
                <Field id={`extra-${x.id}`} label={t.fields.extra} hint={x.statedAt ? t.extraStated(x.statedAt) : undefined}>
                  {(f) => (
                    <Textarea
                      id={f.id}
                      rows={2}
                      className={growing}
                      aria-describedby={f.describedBy}
                      value={x.text}
                      onChange={(e) => setExtra(x.id, { text: e.target.value })}
                    />
                  )}
                </Field>
              </FactItem>
            </li>
          ))}
        </ul>
        <Button id="add-extra" variant="secondary" onClick={addExtra}>
          <PlusIcon />
          {t.addExtra}
        </Button>
      </FactSection>

      {/* Cannot confirm */}
      <FactSection id="sec-cannot" title={s.cannotConfirm} description={t.cannotConfirmHelp}>
        {facts.cannotConfirm.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line px-4 py-6 text-muted">{t.noClaims}</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {facts.cannotConfirm.map((claim) => (
              <li key={claim} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                <span className="min-w-0 flex-1 basis-48 break-words">{claim}</span>
                <Button variant="secondary" size="sm" aria-label={t.removeClaim(claim)} onClick={() => removeClaim(claim)}>
                  {en.common.remove}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </FactSection>
    </div>
  );
}
