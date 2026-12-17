import { google } from "googleapis";
import { retryTransientFailures } from "../retry/retry-transient";
import { extractMessageText, findLinkedInUrl } from "./message-text";
import { getAuthorizedClient, GMAIL_READ_SCOPE } from "./oauth";

/** One alert email reduced to what the opportunity pipeline needs. */
export type AlertMessage = {
  messageId: string;
  threadId?: string;
  text: string;
  linkedInUrl?: string;
};

/** Read-only view of a mailbox, so the import logic can be tested with a fake. */
export interface AlertMailbox {
  listMessageIds(query: string): Promise<string[]>;
  fetchMessage(messageId: string): Promise<AlertMessage>;
}

/** Upper bound per poll so one run never pages through a huge mailbox. */
const MAX_MESSAGES_PER_POLL = 100;
const PAGE_SIZE = 25;

/**
 * Real Gmail mailbox backed by the read-only scope. It only lists and reads:
 * it never marks messages read, archives them or changes labels.
 */
export async function createGmailAlertMailbox(): Promise<AlertMailbox> {
  const auth = await getAuthorizedClient(GMAIL_READ_SCOPE);
  const gmail = google.gmail({ version: "v1", auth });

  return {
    async listMessageIds(query) {
      const messageIds: string[] = [];
      let pageToken: string | undefined;
      do {
        const page = await retryTransientFailures(() =>
          gmail.users.messages.list({ userId: "me", q: query, maxResults: PAGE_SIZE, pageToken }));
        messageIds.push(...(page.data.messages ?? []).flatMap((message) => (message.id ? [message.id] : [])));
        pageToken = page.data.nextPageToken ?? undefined;
      } while (pageToken && messageIds.length < MAX_MESSAGES_PER_POLL);
      return messageIds.slice(0, MAX_MESSAGES_PER_POLL);
    },

    async fetchMessage(messageId) {
      const detail = await retryTransientFailures(() =>
        gmail.users.messages.get({ userId: "me", id: messageId, format: "full" }));
      const text = extractMessageText(detail.data.payload);
      return { messageId, threadId: detail.data.threadId ?? undefined, text, linkedInUrl: findLinkedInUrl(text) };
    },
  };
}
