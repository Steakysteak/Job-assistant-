import Link from "next/link";
import { MailCheck, Send } from "lucide-react";
import { SurfaceSection } from "@/components/ui/surface-section";
import type { EmailTemplate } from "@/types/api";

/**
 * The exact email that would be sent, the template choice, and a list of
 * anything blocking Send. With no blockers, Send opens the confirmation dialog.
 */
export function EmailPreviewPanel({ templates, currentTemplate, recipientEmail, sendBlockers, onSelectTemplate, onSend, children }: {
  templates: EmailTemplate[];
  currentTemplate: EmailTemplate | undefined;
  recipientEmail: string | null;
  sendBlockers: string[];
  onSelectTemplate: (id: string) => void;
  onSend: () => void;
  children?: React.ReactNode;
}) {
  return (
    <SurfaceSection title="Email preview" description="Exact saved template. Nothing is added or rewritten." aside={<MailCheck size={18} color="#176f50" />}>
      <div className="surface-body">
        <label className="field-label" htmlFor="template">Template</label>
        <select id="template" className="select-input" value={currentTemplate?.id ?? ""} disabled={templates.length === 0} onChange={(event) => onSelectTemplate(event.target.value)}>
          {templates.length === 0 && <option value="">Choose a category first</option>}
          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}{template.configured ? "" : " · needs setup"}</option>)}
        </select>

        {currentTemplate && (
          <div className="email-preview">
            <div className="field-help">To: <strong>{recipientEmail || "Choose a recipient"}</strong></div>
            <div className="preview-subject">{currentTemplate.subject}</div>
            <div className="preview-body">{currentTemplate.body}</div>
            {!currentTemplate.configured && <Link className="button button-quiet" href="/settings#templates">Finish this template in Settings →</Link>}
          </div>
        )}

        {sendBlockers.length > 0 && (
          <div className="notice notice-warning">
            <strong>Send is disabled until:</strong>
            <ul className="blocker-list">{sendBlockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul>
          </div>
        )}
        {children}
        <div className="button-row">
          <button className="button button-primary" type="button" disabled={sendBlockers.length > 0} onClick={onSend}>
            <Send />Review and send application
          </button>
        </div>
      </div>
    </SurfaceSection>
  );
}
