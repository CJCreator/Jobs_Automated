"use client";

import Link from "next/link";
import { AlertIcon } from "@/components/ui/icons";
import { Button, buttonClass } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

// Replaces the page (and the app shell) when rendering throws, so it brings its
// own main landmark. What happened, that data is safe, and two ways out.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-read flex-col justify-center px-4 py-16 sm:px-6">
      <div role="alert" className="flex flex-col items-center gap-6 rounded-xl border border-line bg-surface px-6 py-12 text-center shadow-1 sm:px-10">
        <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-md border border-danger bg-danger-soft text-danger [&>svg]:size-6">
          <AlertIcon />
        </span>
        <div className="flex max-w-[60ch] flex-col gap-3">
          <h1 tabIndex={-1} className="font-serif text-3xl font-semibold text-balance text-ink">
            {en.errors.errorTitle}
          </h1>
          <p className="text-pretty text-muted">{en.errors.errorBody}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>{en.common.retry}</Button>
          <Link href="/" className={buttonClass("secondary")}>
            {en.errors.notFoundLink}
          </Link>
        </div>
      </div>
    </main>
  );
}
