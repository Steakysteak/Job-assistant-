import type { EmailTemplate, GmailStatus, OpportunityDetail, ResumeStatus, ReviewDraft } from "@/types/api";

/** Inputs the review page has when deciding whether Send may be enabled. */
export type ReadinessInput = {
  opportunity: OpportunityDetail;
  draft: ReviewDraft;
  template: EmailTemplate | undefined;
  gmail: GmailStatus | null;
  resume: ResumeStatus | null;
};

/**
 * Every reason the Send button is disabled, in the order the user should fix them.
 * An empty list means the user may open the confirmation dialog. The server
 * re-checks all of this, so this list only explains the UI state.
 */
export function listSendBlockers({ opportunity, draft, template, gmail, resume }: ReadinessInput): string[] {
  const blockers: string[] = [];
  if (opportunity.status === "SENT") blockers.push("This application has already been sent.");
  if (opportunity.status === "IGNORED") blockers.push("This opportunity is ignored. Restore it first.");
  if (hasUnresolvedSend(opportunity)) blockers.push("A previous send is uncertain. Record whether it was sent (below).");
  if (opportunity.allExtractedEmails.length === 0) blockers.push("No email address was found in the post. The app never guesses one.");
  else if (!draft.recipientEmail) blockers.push("Choose one recipient.");
  if (draft.category === "NEEDS_REVIEW") blockers.push("Choose a category (Frontend, Full Stack, Backend or GenAI).");
  if (!template) blockers.push("No template exists for this category.");
  else if (!template.isActive) blockers.push("This template is turned off in Settings.");
  else if (!template.configured) blockers.push(`Template still contains placeholders: ${template.unresolvedPlaceholders.join(", ")}.`);
  if (!gmail?.connected) blockers.push("Connect Gmail in Settings.");
  if (resume?.problem) blockers.push(`Resume attachment: ${resume.problem}`);
  return blockers;
}

/** A PENDING or UNKNOWN attempt might already be in the recipient's inbox. */
export function hasUnresolvedSend(opportunity: OpportunityDetail): boolean {
  return opportunity.sends.some((send) => send.status === "PENDING" || send.status === "UNKNOWN");
}

/** Builds the editable draft from a loaded opportunity; a single email is pre-selected. */
export function createReviewDraft(opportunity: OpportunityDetail): ReviewDraft {
  const onlyEmail = opportunity.allExtractedEmails.length === 1 ? opportunity.allExtractedEmails[0] : null;
  return {
    recipientEmail: opportunity.recipientEmail ?? onlyEmail,
    jobTitle: opportunity.jobTitle,
    company: opportunity.company,
    location: opportunity.location,
    workMode: opportunity.workMode,
    experience: opportunity.experience,
    category: opportunity.category,
    technologiesText: opportunity.technologies.join(", "),
  };
}

/** Converts the draft into the PATCH payload the API expects. */
export function toCorrectionsPayload(draft: ReviewDraft) {
  const { technologiesText, recipientEmail, ...fields } = draft;
  return {
    ...fields,
    recipientEmail: recipientEmail ?? "",
    technologies: technologiesText.split(",").map((item) => item.trim()).filter(Boolean),
  };
}
