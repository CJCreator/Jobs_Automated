import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, Notice } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export const metadata: Metadata = { title: en.checkEmail.title };

const t = en.checkEmail;

// Every email-link request the sign-in page accepts ends here: link sent, address not allowed to sign up, requests
// limited, or the limiter down. The page reads nothing from the request, so it cannot show
// which of those happened or whether the address has an account.
export default function CheckEmailPage() {
  return (
    <main id="main" tabIndex={-1} className="flex min-h-dvh flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-16">
      <div className="w-full max-w-read rounded-xl border border-line bg-surface px-4 py-8 shadow-1 sm:px-8 sm:py-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-6">
          <p className="font-serif text-2xl font-semibold text-brand">{en.product}</p>
          {/* Neutral, not a success tick: the page does not know whether anything was sent. */}
          <span className="flex size-12 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <MailIcon />
          </span>
          <div className="space-y-3">
            <h1 tabIndex={-1} className="font-serif text-3xl font-semibold text-balance">
              {t.title}
            </h1>
            <p className="text-muted">{t.body}</p>
          </div>

          <Notice tone="info">
            <p>{t.delay}</p>
            <p>{t.limited}</p>
          </Notice>

          <Link href="/sign-in" className={buttonClass("secondary", "lg", "self-start")}>
            {t.back}
          </Link>
        </div>
      </div>
    </main>
  );
}

// Same grid and stroke as components/ui/icons.tsx, which has no mail icon.
function MailIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3.5 7l8.5 6 8.5-6" />
    </svg>
  );
}
