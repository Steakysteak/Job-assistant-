import { z } from "zod";
import { prisma } from "../db";
import { ROLE_CATEGORIES } from "../domain/enums";
import { deriveReviewStatus, isFinalStatus } from "./review-status";
import { decodeOpportunityLists, parseStringArray, stringifyStringArray } from "./serialization";

/** Corrections a user may make on the review page. Every field is optional. */
export const reviewCorrectionsSchema = z.object({
  recipientEmail: z.string().trim().toLowerCase().email().max(254).or(z.literal("")).nullable().optional(),
  jobTitle: z.string().trim().max(200).optional(),
  company: z.string().trim().max(200).optional(),
  location: z.string().trim().max(200).optional(),
  workMode: z.string().trim().max(100).optional(),
  experience: z.string().trim().max(100).optional(),
  technologies: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  category: z.enum(ROLE_CATEGORIES).optional(),
});
export type ReviewCorrections = z.infer<typeof reviewCorrectionsSchema>;

/** Raised when an action is not allowed in the opportunity's current state. Message is user-safe. */
export class OpportunityStateError extends Error {}

/** Full opportunity with send attempts (newest first), list columns decoded. Null if missing. */
export async function getOpportunityDetail(id: string) {
  const opportunity = await prisma.opportunity.findUnique({
    where: { id },
    include: { sends: { orderBy: { createdAt: "desc" } } },
  });
  return opportunity ? decodeOpportunityLists(opportunity) : null;
}

/**
 * Saves review corrections and re-derives the status (READY / PENDING_REVIEW /
 * NEEDS_REVIEW). Sent or ignored opportunities keep their status.
 */
export async function applyReviewCorrections(id: string, corrections: ReviewCorrections) {
  const current = await requireOpportunity(id);
  const { technologies, recipientEmail, ...fields } = corrections;
  const nextRecipient = recipientEmail === undefined ? current.recipientEmail : recipientEmail || null;
  const nextCategory = fields.category ?? current.category;
  const nextStatus = isFinalStatus(current.status)
    ? current.status
    : deriveReviewStatus({ category: nextCategory, recipientEmail: nextRecipient, extractedEmails: parseStringArray(current.allExtractedEmails) });

  const updated = await prisma.opportunity.update({
    where: { id },
    data: {
      ...fields,
      recipientEmail: nextRecipient,
      status: nextStatus,
      ...(technologies ? { technologies: stringifyStringArray(technologies) } : {}),
    },
  });
  return decodeOpportunityLists(updated);
}

/** Hides an opportunity from the pending queue without deleting it. */
export async function ignoreOpportunity(id: string) {
  const current = await requireOpportunity(id);
  if (current.status === "SENT") throw new OpportunityStateError("A sent application cannot be ignored.");
  return prisma.opportunity.update({ where: { id }, data: { status: "IGNORED" } });
}

/** Brings an ignored opportunity back into review with a freshly derived status. */
export async function restoreOpportunity(id: string) {
  const current = await requireOpportunity(id);
  if (current.status !== "IGNORED") throw new OpportunityStateError("Only ignored opportunities can be restored.");
  const status = deriveReviewStatus({
    category: current.category,
    recipientEmail: current.recipientEmail,
    extractedEmails: parseStringArray(current.allExtractedEmails),
  });
  return prisma.opportunity.update({ where: { id }, data: { status } });
}

/** Loads an opportunity or throws a user-safe error. */
export async function requireOpportunity(id: string) {
  const opportunity = await prisma.opportunity.findUnique({ where: { id } });
  if (!opportunity) throw new OpportunityStateError("Opportunity not found.");
  return opportunity;
}
