/**
 * Shared enum-like constants for the whole app (server, worker and UI).
 * SQLite has no native enums, so these lists are the single source of truth
 * for every string stored in `category`, `status` and `source` columns.
 */

/** Role categories that own an email template and can therefore be sent. */
export const SENDABLE_CATEGORIES = ["FRONTEND", "FULL_STACK", "BACKEND", "GENAI"] as const;
export type SendableCategory = (typeof SENDABLE_CATEGORIES)[number];

/** Category used when the classifier cannot decide; a human must choose. */
export const NEEDS_REVIEW_CATEGORY = "NEEDS_REVIEW" as const;

export const ROLE_CATEGORIES = [...SENDABLE_CATEGORIES, NEEDS_REVIEW_CATEGORY] as const;
export type RoleCategory = (typeof ROLE_CATEGORIES)[number];

/** Lifecycle of an opportunity from intake to sent/ignored. */
export const OPPORTUNITY_STATUSES = [
  "PENDING_REVIEW",
  "READY",
  "SENT",
  "FAILED",
  "IGNORED",
  "NEEDS_REVIEW",
] as const;
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number];

/** Outcome of one Gmail send attempt. UNKNOWN means Gmail never confirmed either way. */
export const SEND_STATUSES = ["PENDING", "SENT", "FAILED", "UNKNOWN"] as const;
export type SendStatus = (typeof SEND_STATUSES)[number];

/** Send attempts that count as "this email may already be in the recipient's inbox". */
export const SEND_STATUSES_BLOCKING_RESEND: SendStatus[] = ["PENDING", "SENT", "UNKNOWN"];

/** Where an opportunity came from. Only approved, non-scraping sources exist. */
export const OPPORTUNITY_SOURCES = {
  manual: "MANUAL",
  gmailAlert: "GMAIL_ALERT",
  otherApproved: "OTHER_APPROVED",
} as const;
export type OpportunitySource = (typeof OPPORTUNITY_SOURCES)[keyof typeof OPPORTUNITY_SOURCES];

/** Type guard so untrusted strings from the DB or requests can be narrowed safely. */
export function isSendableCategory(value: string): value is SendableCategory {
  return (SENDABLE_CATEGORIES as readonly string[]).includes(value);
}

/** Display labels for values that underscores-to-spaces would render badly. */
const ENUM_LABEL_OVERRIDES: Record<string, string> = { GENAI: "GEN AI" };

/** Turns `FULL_STACK` into `FULL STACK` for display. */
export function formatEnumLabel(value: string): string {
  return ENUM_LABEL_OVERRIDES[value] ?? value.replaceAll("_", " ");
}
