import { prisma } from "../db";
import { getGmailConnectionStatus } from "../gmail/connection";
import { getWorkerStatus } from "../ingestion/worker-status";
import type { Prisma } from "@prisma/client";
import { getOpportunitySummary, NEEDS_CATEGORY_WHERE, NEEDS_DETAILS_WHERE } from "../opportunities/opportunity-summary";
import { parseStringArray } from "../opportunities/serialization";
import { readRecentSendActivity } from "../sending/send-repository";
import { readSendLimits } from "../settings/app-settings";
import { listTemplates } from "../templates/template-service";
import { buildSetupChecklist } from "./setup-checklist";

/** Most items shown per action-queue group; the History page has the full list. */
const ACTION_QUEUE_LIMIT = 8;

const QUEUE_ROW_SELECT = {
  id: true, source: true, jobTitle: true, company: true, recipientEmail: true,
  category: true, status: true, createdAt: true, allExtractedEmails: true,
} as const;

/**
 * Everything the dashboard needs in one round trip: setup progress, counters,
 * today's send budget, worker health and the queues of items waiting for the user.
 */
export async function getDashboardOverview(now = new Date()) {
  const [summary, gmail, worker, templates, limits, activity, actionQueue] = await Promise.all([
    getOpportunitySummary(),
    getGmailConnectionStatus(),
    getWorkerStatus(now),
    listTemplates(),
    readSendLimits(),
    readRecentSendActivity(now),
    loadActionQueue(),
  ]);
  return {
    summary,
    gmail,
    worker,
    sendBudget: { sentToday: activity.sentToday, dailySendCap: limits.dailySendCap, lastSentAt: activity.lastSentAt },
    setupChecklist: buildSetupChecklist({ gmail, worker, templates }),
    actionQueue,
  };
}

/** Opportunities and send attempts grouped by the action each one needs. */
async function loadActionQueue() {
  const [needsCategory, readyToSend, pendingReview, failed, uncertainSends] = await Promise.all([
    findQueueOpportunities(NEEDS_CATEGORY_WHERE),
    findQueueOpportunities({ status: "READY" }),
    findQueueOpportunities(NEEDS_DETAILS_WHERE),
    findQueueOpportunities({ status: "FAILED" }),
    prisma.emailSend.findMany({
      where: { status: { in: ["PENDING", "UNKNOWN"] } },
      orderBy: { createdAt: "desc" },
      take: ACTION_QUEUE_LIMIT,
      select: {
        id: true, status: true, recipientEmail: true, subjectSnapshot: true, createdAt: true, errorMessageSafe: true,
        opportunity: { select: { id: true, jobTitle: true, company: true } },
      },
    }),
  ]);
  return { needsCategory, readyToSend, pendingReview, failed, uncertainSends };
}

/** Newest opportunities matching `where`, with the JSON email list reduced to a count. */
async function findQueueOpportunities(where: Prisma.OpportunityWhereInput) {
  const rows = await prisma.opportunity.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: ACTION_QUEUE_LIMIT,
    select: QUEUE_ROW_SELECT,
  });
  return rows.map(({ allExtractedEmails, ...row }) => ({ ...row, extractedEmailCount: parseStringArray(allExtractedEmails).length }));
}

