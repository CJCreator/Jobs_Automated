import type { Metadata } from "next";
import { HomeView } from "@/components/home-view";
import { PageHeader } from "@/components/ui/layout";
import { en } from "@/i18n/en";

export const metadata: Metadata = { title: "Home" };

export default function AppHomePage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader overline={en.app.home.overline} title={en.app.home.title} description={en.app.home.intro} />
      {/* The optional segment question sits at the end of HomeView, after the primary content. */}
      <HomeView />
    </div>
  );
}
