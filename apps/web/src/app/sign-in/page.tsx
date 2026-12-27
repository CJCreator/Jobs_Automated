import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { auth, signIn, signInMethods } from "@/auth";
import { BlockIcon, ShieldIcon } from "@/components/ui/icons";
import { Button, Field, Input, Notice } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export const metadata: Metadata = { title: "Sign in" };

const t = en.signIn;

// A failed sign-in throws AuthError, which would otherwise surface as a 500
// page. Send the person back here with a flag so the page can say so. The
// redirect that a successful sign-in throws is not an AuthError and passes through.
async function attempt(provider: string, options: Record<string, string>) {
  try {
    await signIn(provider, { ...options, redirectTo: "/app" });
  } catch (e) {
    if (e instanceof AuthError) redirect(e.type === "AccessDenied" ? "/sign-in?error=AccessDenied" : "/sign-in?error=1");
    throw e;
  }
}

async function googleAction() {
  "use server";
  await attempt("google", {});
}

async function emailAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  await attempt("resend", { email });
}

async function devAction(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return;
  await attempt("dev", { email });
}

// Checked by the browser, with no script: the message shows once the field has
// been edited and left (or submitted). Its line is always reserved, so the
// button below does not move.
function EmailField({ id, hint }: { id: string; hint?: string }) {
  const messageId = `${id}-message`;
  return (
    <Field id={id} label={t.emailLabel} hint={hint}>
      {(f) => (
        <>
          <Input
            id={f.id}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            aria-describedby={f.describedBy ? `${f.describedBy} ${messageId}` : messageId}
            className="peer lowercase user-invalid:border-danger user-invalid:not-disabled:hover:border-danger"
          />
          {/* The wrapper stays visible, so a screen reader hears the message only when it shows. */}
          <div id={messageId} className="peer-user-invalid:[&>p]:visible">
            <p className="invisible flex items-start gap-1.5 text-sm font-medium text-danger">
              <BlockIcon className="mt-0.5 shrink-0" />
              <span>{t.emailError}</span>
            </p>
          </div>
        </>
      )}
    </Field>
  );
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const session = await auth();
  if (session) redirect("/app");
  const methods = signInMethods();
  const any = methods.google || methods.email || methods.dev;
  // Auth.js sends a failed sign-in back here with ?error=<code>. The code is
  // never shown; one plain sentence covers every cause.
  const errorParam = (await searchParams).error;
  const failed = Boolean(errorParam);
  // The refusal text is the same for every refused address.
  const denied = errorParam === "AccessDenied";

  return (
    <main id="main" tabIndex={-1} className="flex min-h-dvh flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-16">
      <div className="w-full max-w-read rounded-xl border border-line bg-surface px-4 py-8 shadow-1 sm:px-8 sm:py-12">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="space-y-3">
            <p className="font-serif text-2xl font-semibold text-brand">{en.product}</p>
            <h1 tabIndex={-1} className="font-serif text-3xl font-semibold text-balance">
              {t.title}
            </h1>
            {any ? <p className="text-muted">{t.intro}</p> : null}
            <p className="flex items-start gap-2 text-sm">
              <ShieldIcon className="mt-3 shrink-0 text-muted" />
              <Link href="/privacy" className="inline-block min-h-11 py-3 text-brand underline underline-offset-4">
                {en.notice.signInPrivacyLink}
              </Link>
            </p>
          </div>

          {failed ? (
            <Notice tone="danger" role="alert" title={t.failedTitle}>
              {denied ? en.signUpGate.invitationOnly : t.failedBody}
            </Notice>
          ) : null}

          {!any ? (
            <Notice tone="warn" title={t.notConfigured} />
          ) : (
            <div className="space-y-6">
              {methods.google ? (
                <form action={googleAction}>
                  <Button type="submit" variant="secondary" size="lg" className="w-full">
                    {t.google}
                  </Button>
                </form>
              ) : null}

              {methods.google && methods.email ? (
                <div aria-hidden="true" className="flex items-center gap-3 text-sm text-muted">
                  <span className="flex-1 border-t border-line" />
                  {t.or}
                  <span className="flex-1 border-t border-line" />
                </div>
              ) : null}

              {methods.email ? (
                <form action={emailAction} className="space-y-3">
                  <EmailField id="signin-email" hint={t.emailHelp} />
                  <Button type="submit" size="lg" className="w-full">
                    {t.emailButton}
                  </Button>
                </form>
              ) : null}

              {methods.dev ? (
                <form
                  action={devAction}
                  className={methods.google || methods.email ? "space-y-3 border-t border-line pt-6" : "space-y-3"}
                >
                  <h2 className="font-serif text-xl font-semibold">{t.devHeading}</h2>
                  <Notice tone="warn">{t.devWarning}</Notice>
                  <EmailField id="dev-email" />
                  <Button type="submit" variant="secondary" size="lg" className="w-full">
                    {t.devButton}
                  </Button>
                </form>
              ) : null}
            </div>
          )}
        </div>
      </div>

      <Link href="/" className="mt-4 inline-flex min-h-11 items-center text-brand underline underline-offset-4">
        {t.back}
      </Link>
    </main>
  );
}
