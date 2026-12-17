import { NEEDS_REVIEW_CATEGORY, type OpportunityStatus } from "../domain/enums";

/** Fields that decide whether a reviewed opportunity is ready to send. */
export type ReviewState = {
  category: string;
  recipientEmail: string | null | undefined;
  extractedEmails: string[];
};

/**
 * Status after a review edit: NEEDS_REVIEW until a category is chosen,
 * READY once the recipient is one of the extracted addresses,
 * otherwise still PENDING_REVIEW.
 */
export function deriveReviewStatus(state: ReviewState): OpportunityStatus {
  if (state.category === NEEDS_REVIEW_CATEGORY) return "NEEDS_REVIEW";
  return isExtractedRecipient(state.recipientEmail, state.extractedEmails) ? "READY" : "PENDING_REVIEW";
}

/** Recipients must come from the post itself; the app never sends to typed-in or guessed addresses. */
export function isExtractedRecipient(recipientEmail: string | null | undefined, extractedEmails: string[]): boolean {
  if (!recipientEmail) return false;
  return extractedEmails.map((email) => email.toLowerCase()).includes(recipientEmail.toLowerCase());
}

/** Statuses that review edits must not overwrite. */
export function isFinalStatus(status: string): boolean {
  return status === "SENT" || status === "IGNORED";
}
