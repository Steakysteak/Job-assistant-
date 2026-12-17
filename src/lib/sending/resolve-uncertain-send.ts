import { z } from "zod";
import { prisma } from "../db";
import { OpportunityStateError } from "../opportunities/opportunity-service";
import { deriveReviewStatus } from "../opportunities/review-status";
import { parseStringArray } from "../opportunities/serialization";

/**
 * The user's answer after checking Gmail Sent for an uncertain attempt:
 * `SENT` means it is there, `NOT_SENT` means it is not and may be retried.
 */
export const resolveSendSchema = z.object({ outcome: z.enum(["SENT", "NOT_SENT"]) });
export type UncertainSendOutcome = z.infer<typeof resolveSendSchema>["outcome"];

const UNRESOLVED_STATUSES = ["PENDING", "UNKNOWN"];

/**
 * Resolves a PENDING/UNKNOWN attempt from the user's manual check, since the
 * send-only Gmail scope cannot read the Sent folder. NOT_SENT makes the
 * attempt FAILED, so the duplicate guard allows a new, deliberate send.
 */
export async function resolveUncertainSend(sendId: string, outcome: UncertainSendOutcome): Promise<void> {
  const attempt = await prisma.emailSend.findUnique({ where: { id: sendId }, include: { opportunity: true } });
  if (!attempt) throw new OpportunityStateError("Send attempt not found.");
  if (!UNRESOLVED_STATUSES.includes(attempt.status)) throw new OpportunityStateError("Only pending or uncertain attempts can be resolved.");

  if (outcome === "SENT") {
    await prisma.$transaction([
      prisma.emailSend.update({ where: { id: sendId }, data: { status: "SENT", sentAt: new Date(), errorCode: "CONFIRMED_BY_USER", errorMessageSafe: "Marked as sent after checking Gmail Sent." } }),
      prisma.opportunity.update({ where: { id: attempt.opportunityId }, data: { status: "SENT" } }),
    ]);
    return;
  }

  const { opportunity } = attempt;
  const reviewStatus = deriveReviewStatus({
    category: opportunity.category,
    recipientEmail: opportunity.recipientEmail,
    extractedEmails: parseStringArray(opportunity.allExtractedEmails),
  });
  await prisma.$transaction([
    prisma.emailSend.update({ where: { id: sendId }, data: { status: "FAILED", errorCode: "NOT_SENT_CONFIRMED_BY_USER", errorMessageSafe: "Marked as not sent after checking Gmail Sent." } }),
    prisma.opportunity.update({ where: { id: attempt.opportunityId }, data: { status: reviewStatus } }),
  ]);
}
