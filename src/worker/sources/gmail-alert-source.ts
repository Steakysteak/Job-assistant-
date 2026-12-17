import { prisma } from "@/lib/db";
import { OPPORTUNITY_SOURCES } from "@/lib/domain/enums";
import { createGmailAlertMailbox } from "@/lib/gmail/alert-reader";
import { GmailConnectionError } from "@/lib/gmail/oauth";
import { getGmailIngestionState, GMAIL_ALERT_SOURCE } from "@/lib/ingestion/ingestion-state";
import { computeNextPollAt, isPollDue } from "@/lib/ingestion/poll-schedule";
import { analyzeAndStoreOpportunity } from "@/lib/opportunities/create-opportunity";
import type { IngestionSource } from "./ingestion-source";
import { importNewAlertMessages, type AlertStore } from "./import-alert-messages";

/** Stores alerts as PENDING_REVIEW opportunities keyed by Gmail message ID. */
const opportunityAlertStore: AlertStore = {
  async hasMessage(messageId) {
    const existing = await prisma.opportunity.findUnique({ where: { sourceMessageId: messageId }, select: { id: true } });
    return Boolean(existing);
  },
  async saveMessage(message) {
    await analyzeAndStoreOpportunity(message.text, {
      source: OPPORTUNITY_SOURCES.gmailAlert,
      sourceMessageId: message.messageId,
      sourceThreadId: message.threadId,
      sourceReference: message.linkedInUrl,
    });
  },
};

/**
 * Read-only Gmail intake of job-alert emails the user routed to a label.
 * Records attempt, success and safe error state so the UI can show progress.
 */
export const gmailAlertSource: IngestionSource = {
  name: "gmail-alerts",

  async pollIfDue(now) {
    const state = await getGmailIngestionState();
    if (!isPollDue(state, now)) return;
    const nextPollAt = computeNextPollAt(now, state.pollIntervalMinutes);
    await updateState({ lastAttemptAt: now, nextPollAt });
    try {
      const mailbox = await createGmailAlertMailbox();
      const summary = await importNewAlertMessages(mailbox, state.query, opportunityAlertStore);
      await updateState({ lastSuccessfulPollAt: new Date(), lastErrorSafe: null });
      console.info(`[gmail-alerts] listed=${summary.listed} imported=${summary.imported} known=${summary.skippedKnown} empty=${summary.skippedEmpty}`);
    } catch (error) {
      const safeMessage = describePollError(error);
      await updateState({ lastErrorSafe: safeMessage });
      console.error(`[gmail-alerts] poll failed: ${safeMessage}`);
    }
  },
};

function updateState(data: { lastAttemptAt?: Date; nextPollAt?: Date; lastSuccessfulPollAt?: Date; lastErrorSafe?: string | null }) {
  return prisma.ingestionState.update({ where: { source: GMAIL_ALERT_SOURCE }, data });
}

/** Error text safe to store and display: no tokens, addresses or message content. */
function describePollError(error: unknown): string {
  if (error instanceof GmailConnectionError) return error.message;
  const httpStatus = (error as { response?: { status?: number } })?.response?.status;
  if (httpStatus === 400) return "Gmail rejected the search query. Check the label/query in Settings.";
  if (httpStatus === 401 || httpStatus === 403) return "Gmail authorization failed. Reconnect Gmail from Settings.";
  return "Gmail polling failed. It will be retried at the next poll.";
}
