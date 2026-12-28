// Header and footer shared by the signed-out pages. Each page renders its own <main>.

import Link from "next/link";
import { buttonClass } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.landing;
const column = "mx-auto flex w-full max-w-shell items-center justify-between gap-4 px-4 sm:px-6 lg:px-8";

export function PublicHeader() {
  return (
    <header className="glass sticky top-0 z-header border-b border-line">
      <div className={`${column} min-h-14 md:min-h-16`}>
        <Link href="/" className="inline-flex min-h-11 items-center whitespace-nowrap font-serif text-2xl font-semibold text-brand">
          {en.product}
        </Link>
        <nav aria-label="Header">
          <Link href="/sign-in" className={buttonClass("secondary", "md", "whitespace-nowrap")}>
            {t.signIn}
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter({ onPrivacy = false }: { onPrivacy?: boolean }) {
  return (
    <footer className="border-t border-line">
      <div className={`${column} flex-wrap py-6 text-sm text-muted`}>
        <p>{t.footer}</p>
        <Link
          href="/privacy"
          aria-current={onPrivacy ? "page" : undefined}
          className="inline-flex min-h-11 items-center text-brand underline underline-offset-4"
        >
          {en.notice.privacyLink}
        </Link>
      </div>
    </footer>
  );
}
