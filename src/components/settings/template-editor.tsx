import { Mail, Save } from "lucide-react";
import { FeedbackNotice } from "@/components/ui/feedback-notice";
import { SurfaceSection } from "@/components/ui/surface-section";
import { TextField } from "@/components/ui/text-field";
import { useTemplateEditor } from "@/hooks/use-template-editor";
import { formatEnumLabel, SENDABLE_CATEGORIES } from "@/lib/domain/enums";

/** Tabbed editor for the category templates. Text is saved and sent exactly as typed. */
export function TemplateEditor() {
  const editor = useTemplateEditor();
  const template = editor.currentTemplate;

  return (
    <SurfaceSection id="templates" className="setting-section" title="Application email templates" description="One plain-text template per category, sent unchanged." aside={<Mail size={18} color="#176f50" />}>
      <div className="template-tabs" role="tablist" aria-label="Template category">
        {SENDABLE_CATEGORIES.map((category) => {
          const isConfigured = editor.templates.find((item) => item.category === category)?.configured;
          return (
            <button key={category} type="button" role="tab" aria-selected={editor.selectedCategory === category}
              className={`template-tab${editor.selectedCategory === category ? " active" : ""}`} onClick={() => editor.setSelectedCategory(category)}>
              {formatEnumLabel(category)} {isConfigured ? "✓" : "•"}
            </button>
          );
        })}
      </div>
      {template ? (
        <div className="surface-body">
          <div className="form-grid">
            <TextField label="Template name" value={template.name} onChange={(value) => editor.updateCurrent("name", value)} />
            <TextField label="Subject" value={template.subject} onChange={(value) => editor.updateCurrent("subject", value)} />
            <div className="form-field full">
              <label className="field-label" htmlFor="template-body">Plain-text body</label>
              <textarea id="template-body" className="textarea template-body" value={template.body} onChange={(event) => editor.updateCurrent("body", event.target.value)} />
            </div>
            <div className="form-field full">
              <label className="check-row"><input type="checkbox" checked={template.isActive} onChange={(event) => editor.updateCurrent("isActive", event.target.checked)} />Template active</label>
              <p className="field-help">Replace {"{{REPLACE_ME}}"}, [YOUR NAME] and [ADD RESUME LINK] with your own text. They are never filled in automatically, and Send stays disabled while any remain. Wrap text in **double asterisks** to send it in bold.</p>
            </div>
          </div>
          <div className="button-row">
            <button className="button button-primary" type="button" onClick={() => void editor.saveCurrent()} disabled={editor.isSaving}><Save />Save template</button>
            <span className={`status-indicator ${template.configured ? "connected" : ""}`}>{template.configured ? "Ready to send" : "Setup required"}</span>
          </div>
          <FeedbackNotice feedback={editor.feedback} />
        </div>
      ) : <div className="loading">{editor.feedback?.text ?? "Loading templates…"}</div>}
    </SurfaceSection>
  );
}
