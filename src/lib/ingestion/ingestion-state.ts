import { prisma } from "../db";
import { OPPORTUNITY_SOURCES } from "../domain/enums";

/** Row key of the Gmail alert source in the `IngestionState` table. */
export const GMAIL_ALERT_SOURCE = OPPORTUNITY_SOURCES.gmailAlert;

/** A dedicated label keeps the worker away from the rest of the mailbox. */
export const DEFAULT_GMAIL_ALERT_QUERY = "label:Job-Leads/To-Process newer_than:30d";
export const DEFAULT_POLL_INTERVAL_MINUTES = 5;
export const MIN_POLL_INTERVAL_MINUTES = 5;
export const MAX_POLL_INTERVAL_MINUTES = 60;

/** Polling configuration a user can change in Settings. */
export type IngestionConfig = { isEnabled: boolean; query: string; pollIntervalMinutes: number };

/**
 * Loads the Gmail ingestion row, creating it with safe defaults (disabled)
 * when the database was never seeded.
 */
export async function getGmailIngestionState() {
  return prisma.ingestionState.upsert({
    where: { source: GMAIL_ALERT_SOURCE },
    update: {},
    create: {
      source: GMAIL_ALERT_SOURCE,
      isEnabled: false,
      query: DEFAULT_GMAIL_ALERT_QUERY,
      pollIntervalMinutes: DEFAULT_POLL_INTERVAL_MINUTES,
    },
  });
}

/** Pauses or resumes polling without changing whether ingestion is enabled. */
export async function setGmailIngestionPaused(isPaused: boolean) {
  await getGmailIngestionState();
  return prisma.ingestionState.update({ where: { source: GMAIL_ALERT_SOURCE }, data: { isPaused } });
}

/**
 * Update operation for the user-facing config. Clearing `nextPollAt` makes the
 * worker apply a new query or interval on its next tick instead of waiting.
 */
export function buildIngestionConfigWrite(config: IngestionConfig) {
  return prisma.ingestionState.upsert({
    where: { source: GMAIL_ALERT_SOURCE },
    update: { ...config, nextPollAt: null },
    create: { source: GMAIL_ALERT_SOURCE, ...config },
  });
}
