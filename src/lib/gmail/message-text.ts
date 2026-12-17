import { convert } from "html-to-text";

/** The subset of a Gmail message part this app reads. */
export type GmailMessagePart = {
  mimeType?: string | null;
  body?: { data?: string | null } | null;
  parts?: GmailMessagePart[] | null;
};

/** Collected text bodies from a MIME tree, grouped by type. */
type MessageBodies = { plain: string[]; html: string[] };

/**
 * Readable text of a Gmail message: text/plain when present, otherwise
 * text/html converted to text. Scripts, styles and markup never survive,
 * so the result can be parsed as inert data.
 */
export function extractMessageText(payload: GmailMessagePart | null | undefined): string {
  if (!payload) return "";
  const bodies: MessageBodies = { plain: [], html: [] };
  collectBodies(payload, bodies);
  if (bodies.plain.length) return bodies.plain.join("\n");
  return bodies.html.map(htmlToPlainText).join("\n");
}

/** First LinkedIn URL in the text, shown as a link the user opens manually. Never fetched. */
export function findLinkedInUrl(text: string): string | undefined {
  return text.match(/https:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/[A-Za-z0-9/?=&_%.~-]+/i)?.[0];
}

/** Depth-first walk of the MIME tree, decoding text parts into `bodies`. */
function collectBodies(part: GmailMessagePart, bodies: MessageBodies): void {
  if (part.body?.data) {
    const decoded = Buffer.from(part.body.data, "base64url").toString("utf8");
    if (part.mimeType === "text/plain") bodies.plain.push(decoded);
    if (part.mimeType === "text/html") bodies.html.push(decoded);
  }
  for (const child of part.parts ?? []) collectBodies(child, bodies);
}

function htmlToPlainText(html: string): string {
  return convert(html, {
    wordwrap: false,
    selectors: [
      { selector: "img", format: "skip" },
      { selector: "a", options: { hideLinkHrefIfSameAsText: true } },
    ],
  });
}
