import { formatEnumLabel } from "@/lib/domain/enums";

/** Colour per status/category value; anything unlisted uses the neutral badge. */
const BADGE_TONES: Record<string, string> = {
  SENT: "badge-green",
  READY: "badge-green",
  FRONTEND: "badge-blue",
  BACKEND: "badge-blue",
  FULL_STACK: "badge-blue",
  GENAI: "badge-blue",
  NEEDS_REVIEW: "badge-amber",
  PENDING_REVIEW: "badge-amber",
  PENDING: "badge-amber",
  UNKNOWN: "badge-red",
  FAILED: "badge-red",
  GMAIL_ALERT: "badge-violet",
};

/** Small pill for a status, category or source value. */
export function StatusBadge({ value }: { value: string }) {
  return <span className={`badge ${BADGE_TONES[value] ?? ""}`}>{formatEnumLabel(value)}</span>;
}
