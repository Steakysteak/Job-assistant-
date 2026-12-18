import { Paperclip } from "lucide-react";
import { formatFileSize } from "@/lib/format";
import type { ResumeStatus } from "@/types/api";

/** One line saying which resume PDF goes with the email, or that none will. */
export function ResumeAttachmentLine({ resume }: { resume: ResumeStatus | null }) {
  if (!resume) return null;
  if (!resume.isConfigured) return <div className="field-help"><Paperclip size={12} /> No resume attached (set RESUME_PATH in .env to attach one).</div>;
  if (resume.problem) return <div className="field-help error-text"><Paperclip size={12} /> {resume.fileName}: {resume.problem}</div>;
  return <div className="field-help"><Paperclip size={12} /> Attachment: <strong>{resume.fileName}</strong> ({formatFileSize(resume.sizeBytes ?? 0)})</div>;
}
