import type { EmailTemplate, Opportunity } from "@prisma/client";
import { isExtractedRecipient } from "../opportunities/review-status";
import { parseStringArray } from "../opportunities/serialization";
import { isTemplateConfigured } from "../templates/placeholders";

/** Why a send was refused, with the HTTP status the route should return. */
export type SendBlocker = { httpStatus: number; message: string };

/** What the user confirmed in the dialog: these exact values must still match the DB. */
export type ConfirmedEmail = { recipientEmail: string; subjectSnapshot: string; bodySnapshot: string };

/**
 * Checks everything about the opportunity and template that must be true
 * before an email may leave, in the order a user would fix them.
 * Returns the first problem found, or null when the send may proceed.
 */
export function findSendBlocker(
  opportunity: Opportunity,
  template: EmailTemplate | null,
  confirmed: ConfirmedEmail,
): SendBlocker | null {
  if (opportunity.status === "SENT") return { httpStatus: 409, message: "This application was already sent." };
  if (opportunity.status === "IGNORED") return { httpStatus: 409, message: "Restore this opportunity before sending." };
  if (!isExtractedRecipient(confirmed.recipientEmail, parseStringArray(opportunity.allExtractedEmails))) {
    return { httpStatus: 400, message: "Sending is disabled because this recipient was not extracted from the post." };
  }
  if (opportunity.category === "NEEDS_REVIEW") return { httpStatus: 400, message: "Choose a category before sending." };
  if (!template || template.category !== opportunity.category || !template.isActive) {
    return { httpStatus: 400, message: "Choose an active template for this category." };
  }
  if (template.subject !== confirmed.subjectSnapshot || template.body !== confirmed.bodySnapshot) {
    return { httpStatus: 409, message: "The template changed after preview. Reload the review and confirm the current version." };
  }
  if (!isTemplateConfigured(template.subject, template.body)) {
    return { httpStatus: 400, message: "Replace all template placeholders in Settings before sending." };
  }
  return null;
}
