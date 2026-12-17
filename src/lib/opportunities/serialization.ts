/**
 * SQLite has no array type, so list fields are stored as JSON strings.
 * These helpers are the only place that converts between the two forms.
 */

/** Parses a stored JSON array of strings; anything malformed becomes []. */
export function parseStringArray(value: string | null | undefined): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** Serialises a list of strings for storage. */
export function stringifyStringArray(values: string[]): string {
  return JSON.stringify(values);
}

/** An Opportunity row as stored, with its JSON list columns still encoded. */
type StoredListColumns = { allExtractedEmails: string; technologies: string; matchedSignals: string };

/** Replaces JSON-encoded list columns with real arrays for API responses. */
export function decodeOpportunityLists<Row extends StoredListColumns>(row: Row) {
  return {
    ...row,
    allExtractedEmails: parseStringArray(row.allExtractedEmails),
    technologies: parseStringArray(row.technologies),
    matchedSignals: parseStringArray(row.matchedSignals),
  };
}
