import { Save } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { SurfaceSection } from "@/components/ui/surface-section";
import { TextField } from "@/components/ui/text-field";
import { formatEnumLabel, ROLE_CATEGORIES } from "@/lib/domain/enums";
import type { OpportunityDetail, ReviewDraft } from "@/types/api";
import { RecipientField } from "./recipient-field";

/** Editable extracted fields, category choice and classifier explanation. */
export function ReviewDetailsForm({ opportunity, draft, isSaving, onChange, onSave }: {
  opportunity: OpportunityDetail;
  draft: ReviewDraft;
  isSaving: boolean;
  onChange: <Field extends keyof ReviewDraft>(field: Field, value: ReviewDraft[Field]) => void;
  onSave: () => void;
}) {
  return (
    <SurfaceSection title="Extracted details" description="Correct anything the parser missed. Empty means not found." aside={<StatusBadge value={opportunity.status} />}>
      <form className="surface-body" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
        <div className="review-fields">
          <RecipientField emails={opportunity.allExtractedEmails} value={draft.recipientEmail} onChange={(email) => onChange("recipientEmail", email)} />
          <TextField label="Job title" value={draft.jobTitle} onChange={(value) => onChange("jobTitle", value)} />
          <TextField label="Company" value={draft.company} onChange={(value) => onChange("company", value)} />
          <TextField label="Location" value={draft.location} onChange={(value) => onChange("location", value)} />
          <TextField label="Work mode" value={draft.workMode} onChange={(value) => onChange("workMode", value)} />
          <TextField label="Experience" value={draft.experience} onChange={(value) => onChange("experience", value)} />
          <TextField label="Technologies" full value={draft.technologiesText} help="Separate technologies with commas." onChange={(value) => onChange("technologiesText", value)} />
          <div className="form-field full">
            <label className="field-label" htmlFor="category">Category</label>
            <select id="category" className="select-input" value={draft.category} onChange={(event) => onChange("category", event.target.value)}>
              {ROLE_CATEGORIES.map((category) => <option key={category} value={category}>{formatEnumLabel(category)}</option>)}
            </select>
          </div>
        </div>
        <ClassificationNotice opportunity={opportunity} />
        <div className="button-row">
          <button className="button button-secondary" type="submit" disabled={isSaving}><Save />{isSaving ? "Saving" : "Save corrections"}</button>
        </div>
      </form>
    </SurfaceSection>
  );
}

/** Why the classifier chose its category, so the user can judge it. */
function ClassificationNotice({ opportunity }: { opportunity: OpportunityDetail }) {
  const isUnsure = opportunity.classificationConfidence === 0;
  return (
    <div className={`notice ${isUnsure ? "notice-warning" : ""}`}>
      <strong>{isUnsure ? "Needs your decision." : `${Math.round(opportunity.classificationConfidence * 100)}% confidence.`}</strong>{" "}
      {opportunity.classificationExplanation}
      {opportunity.matchedSignals.length > 0 && <div className="field-help">Signals: {opportunity.matchedSignals.join(" · ")}</div>}
    </div>
  );
}
