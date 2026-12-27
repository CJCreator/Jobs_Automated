import type { Metadata } from "next";
import { ResumeView } from "@/components/resume-view";
import { ResumeHeader } from "@/components/resume/resume-header";

export const metadata: Metadata = { title: "Resume and facts" };

export default function ResumePage() {
  return (
    <div className="space-y-8">
      <ResumeHeader />
      <ResumeView />
    </div>
  );
}
