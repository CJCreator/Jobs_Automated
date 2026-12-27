import type { Metadata } from "next";
import Link from "next/link";
import { KeyView } from "@/components/key-view";
import { PageHeader } from "@/components/ui/layout";
import { en } from "@/i18n/en";

export const metadata: Metadata = { title: "AI key" };

const t = en.app.key;

export default function KeyPage() {
  return (
    <div className="mx-auto max-w-read space-y-8">
      <PageHeader
        overline={en.app.nav.key}
        title={t.title}
        description={
          <>
            <span className="block">{t.intro}</span>
            <span className="block">{t.introSent}</span>
            {/* A client-side link, so following it does not forget a key held in memory. */}
            <Link href="/app/privacy#not-stored-title" className="inline-block min-h-8 py-1 text-brand underline underline-offset-4 pointer-coarse:min-h-11">
              {t.privacyLink}
            </Link>
          </>
        }
      />
      <KeyView />
    </div>
  );
}
