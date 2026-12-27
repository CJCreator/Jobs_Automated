import { PageHeader } from "@/components/ui/layout";
import { en } from "@/i18n/en";

const t = en.app.resume;

/** Static page header, shared by the page and its loading state so the swap does not move anything. */
export function ResumeHeader() {
  return <PageHeader overline={t.title} title={t.headerTitle} description={t.rule} />;
}
