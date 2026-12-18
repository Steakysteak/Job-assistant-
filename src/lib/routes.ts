/** Query parameter the dashboard reads to confirm the last successful send. */
export const SENT_RECIPIENT_PARAM = "sent";

/** Dashboard URL to return to after a confirmed send, ready for the next paste. */
export function dashboardAfterSendUrl(recipientEmail: string): string {
  return `/?${SENT_RECIPIENT_PARAM}=${encodeURIComponent(recipientEmail)}#analyze`;
}
