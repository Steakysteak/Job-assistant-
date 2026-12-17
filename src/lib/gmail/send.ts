import { google } from "googleapis";
import { buildRawMessage } from "./mime";
import { getAuthorizedClient, GMAIL_SEND_SCOPE } from "./oauth";

/**
 * Sends one plain-text email through `users.messages.send` and returns Gmail's
 * message ID. The MIME message is built first, so validation errors happen
 * before anything goes over the network.
 */
export async function sendGmailMessage(recipient: string, subject: string, body: string): Promise<string> {
  const raw = buildRawMessage(recipient, subject, body);
  const auth = await getAuthorizedClient(GMAIL_SEND_SCOPE);
  const gmail = google.gmail({ version: "v1", auth });
  const response = await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
  if (!response.data.id) throw new Error("Gmail did not return a message ID.");
  return response.data.id;
}
