import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { OPPORTUNITY_STATUSES, ROLE_CATEGORIES } from "../domain/enums";

/** History filters from the query string; invalid values are ignored instead of failing. */
const historyFiltersSchema = z.object({
  q: z.string().trim().max(200).optional().catch(undefined),
  status: z.enum(OPPORTUNITY_STATUSES).optional().catch(undefined),
  category: z.enum(ROLE_CATEGORIES).optional().catch(undefined),
  from: z.coerce.date().optional().catch(undefined),
  to: z.coerce.date().optional().catch(undefined),
});
export type HistoryFilters = z.infer<typeof historyFiltersSchema>;

const HISTORY_LIMIT = 500;

/** Reads filters from URL search params. */
export function parseHistoryFilters(searchParams: URLSearchParams): HistoryFilters {
  return historyFiltersSchema.parse(Object.fromEntries(searchParams));
}

/** Opportunities matching the filters, newest activity first, each with its send attempts. */
export async function findHistory(filters: HistoryFilters) {
  return prisma.opportunity.findMany({
    where: buildHistoryWhere(filters),
    orderBy: { updatedAt: "desc" },
    take: HISTORY_LIMIT,
    include: { sends: { orderBy: { createdAt: "desc" } } },
  });
}
export type HistoryRecord = Awaited<ReturnType<typeof findHistory>>[number];

/** Prisma filter for the history search. SQLite LIKE is case-insensitive for ASCII. */
export function buildHistoryWhere(filters: HistoryFilters): Prisma.OpportunityWhereInput {
  const where: Prisma.OpportunityWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.category) where.category = filters.category;
  if (filters.from || filters.to) where.createdAt = { gte: filters.from, lte: filters.to };
  if (filters.q) {
    where.OR = [
      { recipientEmail: { contains: filters.q } },
      { company: { contains: filters.q } },
      { jobTitle: { contains: filters.q } },
    ];
  }
  return where;
}

/** The JSON shape the History page needs, without raw post text or email bodies. */
export function toHistoryRow(record: HistoryRecord) {
  return {
    id: record.id,
    createdAt: record.createdAt,
    recipientEmail: record.recipientEmail,
    company: record.company,
    jobTitle: record.jobTitle,
    category: record.category,
    status: record.status,
    sends: record.sends.map((send) => ({
      status: send.status,
      gmailMessageId: send.gmailMessageId,
      sentAt: send.sentAt,
      errorMessageSafe: send.errorMessageSafe,
    })),
  };
}
