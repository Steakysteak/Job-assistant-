import { z } from "zod";
import { hasHeaderNewline } from "../security/normalize-key";

const recipientSchema = z.string().email().max(254);

/** Raised for recipient/subject values that must never reach a MIME header. */
export class InvalidMailHeaderError extends Error {}

/** Rejects invalid recipients and any CR/LF that could inject extra headers. */
export function validateMailHeaders(recipient: string, subject: string): void {
  if (hasHeaderNewline(recipient) || !recipientSchema.safeParse(recipient).success) {
    throw new InvalidMailHeaderError("Recipient email is invalid.");
  }
  if (!subject.trim() || hasHeaderNewline(subject)) {
    throw new InvalidMailHeaderError("Subject is empty or contains an invalid header character.");
  }
}

/**
 * Builds a plain-text RFC 2822 message and base64url-encodes it for Gmail.
 * The body is sent exactly as given apart from CRLF line endings.
 */
export function buildRawMessage(recipient: string, subject: string, body: string): string {
  validateMailHeaders(recipient, subject);
  const message = [
    `To: ${recipient}`,
    `Subject: ${encodeHeaderValue(subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    body.replace(/\r?\n/g, "\r\n"),
  ].join("\r\n");
  return Buffer.from(message, "utf8").toString("base64url");
}

/** RFC 2047 encoded-word for non-ASCII subjects; ASCII subjects pass through. */
function encodeHeaderValue(value: string): string {
  const isAscii = /^[\x00-\x7f]*$/.test(value);
  return isAscii ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}
