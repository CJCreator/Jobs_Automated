import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { auth, signOut } from "@/auth";
import { AppHeader } from "@/components/app-header";
import { MobileTabBar } from "@/components/shell/nav";
import { Toaster } from "@/components/ui/feedback";
import { LogOutIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

async function signOutAction() {
  "use server";
  await signOut({ redirectTo: "/" });
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session) redirect("/sign-in");

  return (
    <Toaster>
      <AppHeader email={session.user.email}>
        {/* Lives in the account menu; AppHeader clears the in-memory AI key when it submits. */}
        <form action={signOutAction}>
          <button type="submit" className={buttonClass("ghost", "md", "w-full justify-start px-3 text-ink")}>
            <LogOutIcon />
            {en.app.signOut}
          </button>
        </form>
      </AppHeader>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-page px-4 pt-8 pb-[calc(var(--tabbar-h)+1.5rem)] sm:px-6 md:pt-12 md:pb-16 lg:px-8"
      >
        {children}
      </main>
      <MobileTabBar />
    </Toaster>
  );
}
