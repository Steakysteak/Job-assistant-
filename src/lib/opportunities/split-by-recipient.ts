import type { Opportunity } from "@prisma/client";
import { prisma } from "../db";
import { deriveReviewStatus } from "./review-status";
import { parseStringArray, stringifyStringArray } from "./serialization";
import { OpportunityStateError, requireOpportunity } from "./opportunity-service";

/**
 * For a post listing several contact emails, turns it into one opportunity per
 * address. The original keeps the first address and each other address gets
 * a copy. Each copy is still reviewed and sent on its own; nothing is sent to all at once.
 * Returns the IDs of every resulting opportunity, original first.
 */
export async function splitOpportunityByRecipient(id: string): Promise<string[]> {
  const original = await requireOpportunity(id);
  const emails = parseStringArray(original.allExtractedEmails);
  if (emails.length < 2) throw new OpportunityStateError("Only posts with more than one email can be split.");
  if (original.status === "SENT") throw new OpportunityStateError("A sent application cannot be split.");

  const [firstEmail, ...otherEmails] = emails;
  const statusFor = (email: string) =>
    deriveReviewStatus({ category: original.category, recipientEmail: email, extractedEmails: [email] });

  return prisma.$transaction(async (transaction) => {
    await transaction.opportunity.update({
      where: { id },
      data: { allExtractedEmails: stringifyStringArray([firstEmail]), recipientEmail: firstEmail, status: statusFor(firstEmail) },
    });
    const copies = [];
    for (const email of otherEmails) {
      copies.push(await transaction.opportunity.create({
        data: {
          ...copyPostFields(original),
          allExtractedEmails: stringifyStringArray([email]),
          recipientEmail: email,
          status: statusFor(email),
        },
      }));
    }
    return [id, ...copies.map((copy) => copy.id)];
  });
}

/** Post content and review edits shared by every copy. IDs, timestamps and the unique message ID are not copied. */
function copyPostFields(original: Opportunity) {
  return {
    source: original.source,
    sourceReference: original.sourceReference,
    sourceThreadId: original.sourceThreadId,
    rawText: original.rawText,
    contentHash: original.contentHash,
    jobTitle: original.jobTitle,
    company: original.company,
    location: original.location,
    workMode: original.workMode,
    experience: original.experience,
    technologies: original.technologies,
    category: original.category,
    classificationConfidence: original.classificationConfidence,
    classificationExplanation: original.classificationExplanation,
    matchedSignals: original.matchedSignals,
  };
}
