import { ResumeHeader } from "@/components/resume/resume-header";
import { ResumeSkeleton } from "@/components/resume/resume-skeleton";

export default function Loading() {
  return (
    <div className="space-y-8">
      <ResumeHeader />
      <ResumeSkeleton />
    </div>
  );
}
