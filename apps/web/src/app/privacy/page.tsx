import type { Metadata } from "next";
import { PrivacyNotice } from "@/components/privacy-notice";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { en } from "@/i18n/en";

export const metadata: Metadata = { title: en.notice.pageTitle };
// The grievance contact comes from environment variables read per request.
export const dynamic = "force-dynamic";

export default function PublicPrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main id="main" tabIndex={-1} className="flex-1 px-4 py-10 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-prose space-y-10">
          <PrivacyNotice />
        </div>
      </main>
      <PublicFooter onPrivacy />
    </div>
  );
}
