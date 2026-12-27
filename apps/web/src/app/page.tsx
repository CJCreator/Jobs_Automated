import type { Metadata } from "next";
import Link from "next/link";
import { DiffText } from "@/components/diff-text";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { FileTextIcon, KeyIcon, ShieldIcon } from "@/components/ui/icons";
import { Badge, buttonClass, Card } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.landing;

// The public address of this deployment, so link previews get an absolute image URL.
function publicOrigin(): URL | undefined {
  try {
    return process.env.AUTH_URL ? new URL(new URL(process.env.AUTH_URL).origin) : undefined;
  } catch {
    return undefined;
  }
}

export function generateMetadata(): Metadata {
  // A page's openGraph replaces the inherited one, so the image from
  // app/opengraph-image.tsx is named here again.
  const images = [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${en.product}: ${t.headline}` }];
  return {
    metadataBase: publicOrigin(),
    openGraph: { type: "website", siteName: en.product, locale: "en_IN", title: t.headline, description: t.lead, images },
    twitter: { card: "summary_large_image", title: t.headline, description: t.lead, images },
  };
}

// Fade and rise on first paint (CSS only). Delays are added per item, 30ms apart.
const enter =
  "transition-[opacity,translate] duration-(--dur-2) ease-(--ease-out) starting:opacity-0 motion-safe:starting:translate-y-2";

const column = "mx-auto w-full max-w-shell px-4 sm:px-6 lg:px-8";
const tile = "flex flex-col gap-3";
const tileIcon = "flex size-10 items-center justify-center rounded-md bg-brand-soft text-xl text-brand";
const tileTitle = "font-serif text-2xl font-semibold";

export default function LandingPage() {
  return (
    <>
      <PublicHeader />

      <main id="main" tabIndex={-1}>
        <section className="border-b border-line bg-(image:--hero-mesh)">
          <div className={`${column} grid gap-12 py-8 sm:py-16 lg:grid-cols-12 lg:items-center lg:py-24`}>
            <div className="lg:col-span-6">
              <p className={`text-overline uppercase text-muted ${enter}`}>{t.overline}</p>
              <h1
                tabIndex={-1}
                className={`mt-3 font-serif text-display font-semibold text-balance text-ink motion-safe:delay-30 ${enter}`}
              >
                {t.headline}
              </h1>
              <p className={`mt-4 max-w-prose text-lg text-muted motion-safe:delay-60 ${enter}`}>{t.lead}</p>
              <div className={`mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 motion-safe:delay-90 ${enter}`}>
                <Link href="/sign-in" className={buttonClass("primary", "lg")}>
                  {t.start}
                </Link>
                <a href="#how" className={buttonClass("link", "md")}>
                  {t.seeHow}
                </a>
              </div>
            </div>

            <div className={`lg:col-span-6 motion-safe:delay-120 ${enter}`}>
              <div
                role="group"
                aria-labelledby="example-title"
                className="space-y-4 rounded-xl border border-line bg-surface p-4 shadow-3 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="example-title" className="font-serif text-xl font-semibold">
                    {t.exampleTitle}
                  </h2>
                  <Badge tone="brand" className="whitespace-nowrap">
                    {t.exampleLabel}
                  </Badge>
                </div>
                <p className="text-sm text-muted">{t.exampleContext}</p>
                <div className="space-y-3 rounded-md border border-line p-4">
                  <DiffText before={t.exampleBefore} after={t.exampleAfter} />
                  <Badge tone="ok">{t.exampleOk}</Badge>
                </div>
                <div className="space-y-3 rounded-md border border-danger p-4">
                  <DiffText before={t.exampleBlockedBefore} after={t.exampleBlockedAfter} />
                  <Badge tone="danger">{t.exampleBlocked}</Badge>
                  <p className="text-sm text-muted">{t.exampleBlockedNote}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="how" aria-labelledby="steps-title" className={`${column} pt-16 lg:pt-24`}>
          <h2 id="steps-title" className="font-serif text-3xl font-semibold">
            {t.stepsTitle}
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-12 md:gap-6">
            {t.steps.map((step, i) => (
              <li key={step.title} className="flex md:col-span-4">
                <Card className="flex w-full flex-col gap-4">
                  <span
                    aria-hidden="true"
                    className="tabular flex size-12 items-center justify-center rounded-full bg-brand-soft font-serif text-2xl font-semibold text-brand"
                  >
                    {i + 1}
                  </span>
                  <div className="space-y-2">
                    <h3 className="font-serif text-xl font-semibold">{step.title}</h3>
                    <p className="text-muted">{step.body}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <div className={`${column} grid gap-4 pb-16 pt-4 md:grid-cols-12 md:gap-6 md:pt-6 lg:pb-24`}>
          <Card className={`${tile} md:col-span-8`}>
            <span className={tileIcon}>
              <ShieldIcon />
            </span>
            <h2 className={tileTitle}>{t.promiseTitle}</h2>
            <p className="max-w-prose text-lg">{t.promise}</p>
          </Card>
          <Card className={`${tile} md:col-span-4`}>
            <span className={tileIcon}>
              <FileTextIcon />
            </span>
            <h2 className={tileTitle}>{t.audienceTitle}</h2>
            <p className="text-muted">{t.audience}</p>
          </Card>
          <Card className={`${tile} md:col-span-12`}>
            <span className={tileIcon}>
              <KeyIcon />
            </span>
            <h2 className={tileTitle}>{t.howKeyTitle}</h2>
            <p className="max-w-prose text-muted">{t.howKey}</p>
          </Card>
        </div>
      </main>

      <PublicFooter />
    </>
  );
}
