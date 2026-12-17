/** Unicode hyphens, en/em dashes and the minus sign, all treated as a plain "-". */
export const UNICODE_DASH_PATTERN = /[‐-―−]/g;

/**
 * Flattens text for rule matching: Unicode-normalises, unifies dashes and
 * collapses all whitespace (including newlines) into single spaces.
 */
export function normalizeText(value: string): string {
  return value
    .normalize("NFKC")
    .replace(UNICODE_DASH_PATTERN, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** Escapes a literal string so it can be embedded inside a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
