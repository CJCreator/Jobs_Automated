import type { Metadata } from "next";
import { signOut } from "@/auth";
import { DeleteAccount } from "@/components/delete-account";
import { ExportData } from "@/components/export-data";
import { DeleteResumeText } from "@/components/delete-resume-text";
import { PrivacyNotice } from "@/components/privacy-notice";
import { Section } from "@/components/ui/layout";
import { en } from "@/i18n/en";

export const metadata: Metadata = { title: "Privacy notice" };
export const dynamic = "force-dynamic";

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/" });
}

// The notice's headings carry these ids (components/privacy-notice.tsx).
const contents = [
  { id: "stored-title", label: en.app.privacy.storedTitle },
  { id: "not-stored-title", label: en.app.privacy.notStoredTitle },
  { id: "sent-title", label: en.app.privacy.sentTitle },
  { id: "recipients-title", label: en.app.privacy.recipientsTitle },
  { id: "retention-title", label: en.app.privacy.retentionTitle },
  { id: "contact-title", label: en.notice.contactTitle },
  { id: "your-data-title", label: en.dataExport.sectionTitle },
];

function ContentsList() {
  return (
    <ul>
      {contents.map((c) => (
        <li key={c.id}>
          <a
            href={`#${c.id}`}
            className="flex min-h-11 items-center py-1 text-sm text-muted underline-offset-4 hover:text-ink hover:underline lg:min-h-8 lg:pointer-coarse:min-h-11"
          >
            {c.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function PrivacyPage() {
  const label = en.dataExport.onThisPage;
  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-8">
      <details className="mb-8 rounded-lg border border-line bg-surface px-4 py-1 lg:hidden">
        <summary className="min-h-11 cursor-pointer content-center font-medium">{label}</summary>
        <nav aria-label={label} className="pb-2">
          <ContentsList />
        </nav>
      </details>

      <div className="hidden lg:col-span-3 lg:block">
        <nav aria-label={label} className="sticky top-24">
          <p className="mb-2 text-overline text-muted">{label}</p>
          <ContentsList />
        </nav>
      </div>

      <div className="min-w-0 space-y-12 lg:col-span-9">
        {/* The notice renders the page's h1 itself, so only the overline sits above it. */}
        <div className="max-w-prose">
          <p className="mb-2 text-overline text-muted">{en.app.nav.privacy}</p>
          <div className="space-y-10 md:space-y-12">
            <PrivacyNotice />
          </div>
        </div>

        <Section id="your-data" title={en.dataExport.sectionTitle}>
          <div className="@container">
            <div className="grid gap-6 @lg:grid-cols-2">
              <ExportData />
              <DeleteAccount signOutAction={signOutAction} />
            </div>
          </div>
        </Section>

        {/* Outside the section: it brings its own h2. */}
        <DeleteResumeText />
      </div>
    </div>
  );
}
