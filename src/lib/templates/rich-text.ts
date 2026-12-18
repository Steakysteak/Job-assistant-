/**
 * The one formatting mark templates support: `**text**` is sent as bold.
 * Everything else in a template stays plain text. Shared by the email builder
 * and the review preview so both show the same thing.
 */

/** One run of template text, bold or not. */
export type TextSegment = { text: string; isBold: boolean };

/** Non-greedy and single-line, so a stray `**` never swallows the rest of the email. */
const BOLD_PATTERN = /\*\*([^*\n]+)\*\*/g;

/** True when the text uses `**bold**` anywhere. */
export function hasBoldMarkers(text: string): boolean {
  return new RegExp(BOLD_PATTERN.source).test(text);
}

/** The text without `**` markers, for the plain-text version of the email. */
export function stripBoldMarkers(text: string): string {
  return text.replace(BOLD_PATTERN, "$1");
}

/** Splits text into plain and bold runs, in order. */
export function splitBoldSegments(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(BOLD_PATTERN)) {
    if (match.index > lastIndex) segments.push({ text: text.slice(lastIndex, match.index), isBold: false });
    segments.push({ text: match[1], isBold: true });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) segments.push({ text: text.slice(lastIndex), isBold: false });
  return segments;
}
