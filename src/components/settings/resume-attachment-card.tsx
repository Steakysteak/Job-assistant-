"use client";

import { Paperclip } from "lucide-react";
import { ResumeAttachmentLine } from "@/components/review/resume-attachment-line";
import { SurfaceSection } from "@/components/ui/surface-section";
import { useResumeStatus } from "@/hooks/use-resume-status";

/** Shows which resume PDF is attached to every application and how to change it. */
export function ResumeAttachmentCard() {
  const resume = useResumeStatus();
  return (
    <SurfaceSection className="setting-section" title="Resume attachment" description="Attached to every application email." aside={<Paperclip size={17} color="#176f50" />}>
      <div className="surface-body stack-tight">
        {resume ? <ResumeAttachmentLine resume={resume} /> : <div className="loading">Loading…</div>}
        <p className="small-muted">To change it, put the PDF in <code>data/resume/</code>, set <code>RESUME_PATH</code> in <code>.env</code> and restart the app. Its file name is what recruiters see.</p>
      </div>
    </SurfaceSection>
  );
}
