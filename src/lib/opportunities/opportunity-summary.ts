import { prisma } from "../db";
import { NEEDS_REVIEW_CATEGORY, OPPORTUNITY_SOURCES, OPPORTUNITY_STATUSES, type OpportunityStatus } from "../domain/enums";

/** Dashboard counters, computed over all records rather than one page. */
export type OpportunitySummary = {
  countsByStatus: Record<OpportunityStatus, number>;
  /** Open items whose category the user must still choose. */
  needsCategory: number;
  /** Open items with a category that still need recipient/detail review. */
  needsDetails: number;
  newGmailLeads: number;
};

/** Statuses that still wait on the user (not ready, sent, failed or ignored). */
export const OPEN_REVIEW_STATUSES = ["PENDING_REVIEW", "NEEDS_REVIEW"];

/** Open items without a category. Category, not status, decides this group. */
export const NEEDS_CATEGORY_WHERE = { status: { in: OPEN_REVIEW_STATUSES }, category: NEEDS_REVIEW_CATEGORY };
/** Open items that have a category but still need their details or recipient checked. */
export const NEEDS_DETAILS_WHERE = { status: { in: OPEN_REVIEW_STATUSES }, category: { not: NEEDS_REVIEW_CATEGORY } };

const RECENT_LIMIT = 100;

/** Counts per status plus unreviewed Gmail alert leads, for the dashboard badges. */
export async function getOpportunitySummary(): Promise<OpportunitySummary> {
  const [grouped, needsCategory, needsDetails, newGmailLeads] = await Promise.all([
    prisma.opportunity.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.opportunity.count({ where: NEEDS_CATEGORY_WHERE }),
    prisma.opportunity.count({ where: NEEDS_DETAILS_WHERE }),
    prisma.opportunity.count({ where: { source: OPPORTUNITY_SOURCES.gmailAlert, status: { in: OPEN_REVIEW_STATUSES } } }),
  ]);
  const countsByStatus = Object.fromEntries(OPPORTUNITY_STATUSES.map((status) => [status, 0])) as Record<OpportunityStatus, number>;
  for (const row of grouped) {
    if (row.status in countsByStatus) countsByStatus[row.status as OpportunityStatus] = row._count._all;
  }
  return { countsByStatus, needsCategory, needsDetails, newGmailLeads };
}

/** Newest opportunities with only the columns the dashboard table shows. */
export async function listRecentOpportunities() {
  return prisma.opportunity.findMany({
    orderBy: { createdAt: "desc" },
    take: RECENT_LIMIT,
    select: { id: true, source: true, jobTitle: true, company: true, recipientEmail: true, category: true, status: true, createdAt: true },
  });
}
