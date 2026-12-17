import type { AlertMailbox, AlertMessage } from "@/lib/gmail/alert-reader";

/** Persistence needed by the importer, injectable for tests. */
export interface AlertStore {
  hasMessage(messageId: string): Promise<boolean>;
  saveMessage(message: AlertMessage): Promise<void>;
}

/** Counts from one import run. Logged, never containing message content. */
export type ImportSummary = { listed: number; imported: number; skippedKnown: number; skippedEmpty: number };

/** Messages shorter than this carry no usable job text (e.g. image-only alerts). */
const MIN_ALERT_TEXT_LENGTH = 20;

/**
 * Imports every message matching `query` that is not stored yet. Messages
 * already seen are skipped by Gmail message ID before being fetched, so
 * re-polling never creates duplicate leads.
 */
export async function importNewAlertMessages(mailbox: AlertMailbox, query: string, store: AlertStore): Promise<ImportSummary> {
  const messageIds = await mailbox.listMessageIds(query);
  const summary: ImportSummary = { listed: messageIds.length, imported: 0, skippedKnown: 0, skippedEmpty: 0 };
  for (const messageId of messageIds) {
    if (await store.hasMessage(messageId)) {
      summary.skippedKnown += 1;
      continue;
    }
    const message = await mailbox.fetchMessage(messageId);
    if (message.text.trim().length < MIN_ALERT_TEXT_LENGTH) {
      summary.skippedEmpty += 1;
      continue;
    }
    await store.saveMessage(message);
    summary.imported += 1;
  }
  return summary;
}
