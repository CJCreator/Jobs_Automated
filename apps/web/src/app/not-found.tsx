import Link from "next/link";
import { SearchIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

// Outside the app shell (no header), so it brings its own main landmark.
// EmptyState's look, with an h1: this is the page's only heading.
export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-read flex-col justify-center px-4 py-16 sm:px-6">
      <div className="flex flex-col items-center gap-6 rounded-xl border border-line bg-surface px-6 py-12 text-center shadow-1 sm:px-10">
        <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-md border border-line bg-surface-2 text-muted [&>svg]:size-6">
          <SearchIcon />
        </span>
        <div className="flex max-w-[60ch] flex-col gap-3">
          <p className="text-overline text-muted">404</p>
          <h1 tabIndex={-1} className="font-serif text-3xl font-semibold text-balance text-ink">
            {en.errors.notFoundTitle}
          </h1>
          <p className="text-pretty text-muted">{en.errors.notFoundBody}</p>
        </div>
        <Link href="/" className={buttonClass("primary")}>
          {en.errors.notFoundLink}
        </Link>
      </div>
    </main>
  );
}
