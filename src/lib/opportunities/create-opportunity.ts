import type { Opportunity } from "@prisma/client";
import { prisma } from "../db";
import { OPPORTUNITY_SOURCES, type OpportunitySource } from "../domain/enums";
import { analyzePost, hashPostContent, type AnalyzedPost } from "./analyze-post";
import { stringifyStringArray } from "./serialization";

/** Where a post came from. Gmail alerts carry their message/thread IDs for de-duplication. */
export type PostOrigin = {
  source?: OpportunitySource;
  sourceMessageId?: string;
  sourceThreadId?: string;
  sourceReference?: string;
};

/** The stored opportunity, and whether it already existed. */
export type StoreResult = { opportunity: Opportunity; isDuplicate: boolean };

/**
 * Analyzes a post and stores it as a new PENDING_REVIEW opportunity, unless the
 * same Gmail message or the same manually pasted text was already stored.
 */
export async function analyzeAndStoreOpportunity(rawText: string, origin: PostOrigin = {}): Promise<StoreResult> {
  const existing = await findExistingOpportunity(rawText, origin);
  if (existing) return { opportunity: existing, isDuplicate: true };
  const opportunity = await prisma.opportunity.create({ data: buildOpportunityRecord(rawText, analyzePost(rawText), origin) });
  return { opportunity, isDuplicate: false };
}

/** A Gmail message is matched by message ID; a manual paste by its content hash. */
async function findExistingOpportunity(rawText: string, origin: PostOrigin): Promise<Opportunity | null> {
  if (origin.sourceMessageId) {
    return prisma.opportunity.findUnique({ where: { sourceMessageId: origin.sourceMessageId } });
  }
  return prisma.opportunity.findFirst({
    where: { contentHash: hashPostContent(rawText), sourceMessageId: null },
    orderBy: { createdAt: "asc" },
  });
}

/** Maps analysis output to a DB row. A single extracted email is pre-selected as recipient. */
function buildOpportunityRecord(rawText: string, analysis: AnalyzedPost, origin: PostOrigin) {
  const { details, emails, classification, contentHash } = analysis;
  return {
    source: origin.source ?? OPPORTUNITY_SOURCES.manual,
    sourceMessageId: origin.sourceMessageId,
    sourceThreadId: origin.sourceThreadId,
    sourceReference: origin.sourceReference,
    rawText,
    contentHash,
    recipientEmail: emails.length === 1 ? emails[0] : null,
    allExtractedEmails: stringifyStringArray(emails),
    jobTitle: details.jobTitle,
    company: details.company,
    location: details.location,
    workMode: details.workMode,
    experience: details.experience,
    technologies: stringifyStringArray(details.technologies),
    category: classification.category,
    classificationConfidence: classification.confidence,
    classificationExplanation: classification.explanation,
    matchedSignals: stringifyStringArray(classification.matchedSignals),
    status: "PENDING_REVIEW" as const,
  };
}
