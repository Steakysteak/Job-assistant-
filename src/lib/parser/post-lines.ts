import { escapeRegExp, UNICODE_DASH_PATTERN } from "./normalize-text";

/** Characters that separate a label from its value: "Location: Pune", "Role - SDE", "Exp | 3 yrs". */
const LABEL_SEPARATOR = String.raw`\s*[:\-|]\s*`;

/** Leading bullets, emojis and hashtags such as "📍 " or "• " before a label. */
const LEADING_DECORATION = /^[^\p{L}\p{N}]+/u;

/**
 * Splits raw post text into trimmed, non-empty lines with decorations removed,
 * so "📍 Location – Pune" becomes "Location - Pune".
 */
export function splitPostLines(rawText: string): string[] {
  return rawText
    .normalize("NFKC")
    .replace(UNICODE_DASH_PATTERN, "-")
    .split(/\r?\n/)
    .map((line) => line.replace(LEADING_DECORATION, "").trim())
    .filter(Boolean);
}

/**
 * Returns the value of the first line shaped like "<label><separator><value>".
 * A separator is required so "Roles and responsibilities" is not read as "Role".
 */
export function findLabelledValue(lines: string[], labels: string[]): string {
  const labelAlternatives = labels.map(escapeRegExp).join("|");
  const labelledLine = new RegExp(String.raw`^(?:${labelAlternatives})${LABEL_SEPARATOR}(.+)$`, "i");
  for (const line of lines) {
    const value = line.match(labelledLine)?.[1]?.trim();
    if (value) return value;
  }
  return "";
}
