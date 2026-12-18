/** Display helpers for the browser. Times are shown in the machine's local zone. */

export function formatDateTime(value: string | null | undefined, fallback = "Not yet"): string {
  return value ? new Date(value).toLocaleString() : fallback;
}

export function formatDate(value: string | null | undefined, fallback = ""): string {
  return value ? new Date(value).toLocaleDateString() : fallback;
}

/** "5 min ago" / "in 3 min" style, for poll times and heartbeats. */
export function formatRelativeTime(value: string | null | undefined, now = Date.now()): string {
  if (!value) return "never";
  const minutes = Math.round((new Date(value).getTime() - now) / 60_000);
  if (minutes === 0) return "just now";
  return minutes > 0 ? `in ${minutes} min` : `${Math.abs(minutes)} min ago`;
}

/** "92 KB" / "1.4 MB" style size for attachments. */
export function formatFileSize(bytes: number): string {
  const kilobytes = bytes / 1024;
  return kilobytes < 1024 ? `${Math.max(1, Math.round(kilobytes))} KB` : `${(kilobytes / 1024).toFixed(1)} MB`;
}

/** Title line for an opportunity row, with fallbacks for missing fields. */
export function describeOpportunity(item: { jobTitle: string; company: string; recipientEmail?: string | null }) {
  return {
    title: item.jobTitle || "Untitled role",
    subtitle: item.company || item.recipientEmail || "Company not identified",
  };
}
