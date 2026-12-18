import { splitBoldSegments } from "../templates/rich-text";

/** Links in the body become clickable; trailing punctuation stays outside the link. */
const URL_PATTERN = /https?:\/\/[^\s<]+[^\s<.,;:!?)]/g;

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/**
 * Renders a template body as minimal HTML: escaped text, `**bold**` as
 * <strong>, links as <a>, and one <br> per line break. One output line per
 * input line keeps every MIME line short.
 */
export function renderHtmlBody(body: string): string {
  const lines = body.split(/\r?\n/).map(renderHtmlLine);
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222">\r\n${lines.join("<br>\r\n")}\r\n</div>`;
}

/** One body line with bold runs and links rendered. */
function renderHtmlLine(line: string): string {
  return splitBoldSegments(line)
    .map(({ text, isBold }) => (isBold ? `<strong>${linkify(escapeHtml(text))}</strong>` : linkify(escapeHtml(text))))
    .join("");
}

function linkify(escapedText: string): string {
  return escapedText.replace(URL_PATTERN, (url) => `<a href="${url}">${url}</a>`);
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}
