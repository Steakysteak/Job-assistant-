import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hasHeaderNewline } from "../security/normalize-key";
import { hasBoldMarkers, stripBoldMarkers } from "../templates/rich-text";
import { renderHtmlBody } from "./html-body";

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

/** A file attached to an outgoing email, such as the resume PDF. */
export type MailAttachment = { fileName: string; contentType: string; content: Buffer };

/** Attachment names go into a quoted MIME parameter, so only plain, safe characters are allowed. */
const SAFE_ATTACHMENT_NAME = /^[\w .()-]{1,120}$/;

/** True when a file name can be placed in the attachment headers unchanged. */
export function isSafeAttachmentName(fileName: string): boolean {
  return SAFE_ATTACHMENT_NAME.test(fileName);
}

/** Base64 lines are wrapped at 76 characters, as RFC 2045 requires. */
const BASE64_LINE_LENGTH = 76;

/**
 * Builds an RFC 2822 message and base64url-encodes it for Gmail. The body is
 * sent exactly as given apart from CRLF line endings. A body using `**bold**`
 * goes out as multipart/alternative (plain text without the markers, plus
 * HTML). With an attachment the message becomes multipart/mixed: body plus file.
 */
export function buildRawMessage(recipient: string, subject: string, body: string, attachment: MailAttachment | null = null): string {
  validateMailHeaders(recipient, subject);
  const headers = [`To: ${recipient}`, `Subject: ${encodeHeaderValue(subject)}`, "MIME-Version: 1.0"];
  const content = attachment ? buildMixedContent(body, attachment) : buildBodyPart(body);
  return Buffer.from([...headers, ...content].join("\r\n"), "utf8").toString("base64url");
}

/** The body as plain text, or as plain text plus HTML when it uses bold. */
function buildBodyPart(body: string): string[] {
  if (!hasBoldMarkers(body)) return buildTextPart(body);
  return buildMultipart("alternative", [buildTextPart(stripBoldMarkers(body)), buildHtmlPart(body)]);
}

/** Headers and content of the HTML body part. */
function buildHtmlPart(body: string): string[] {
  return ["Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: 8bit", "", renderHtmlBody(body)];
}

/** Headers and content of the plain-text body part. */
function buildTextPart(body: string): string[] {
  return ["Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit", "", body.replace(/\r?\n/g, "\r\n")];
}

/** multipart/mixed content: the text body first, then the attached file. */
function buildMixedContent(body: string, attachment: MailAttachment): string[] {
  if (!isSafeAttachmentName(attachment.fileName)) {
    throw new InvalidMailHeaderError("Attachment file name may only use letters, digits, spaces, dots, dashes, underscores and brackets.");
  }
  return buildMultipart("mixed", [buildBodyPart(body), buildAttachmentPart(attachment)]);
}

/** A multipart container: each part is separated by a fresh random boundary. */
function buildMultipart(subtype: "mixed" | "alternative", parts: string[][]): string[] {
  const boundary = `job-assistant-${randomUUID()}`;
  return [
    `Content-Type: multipart/${subtype}; boundary="${boundary}"`,
    "",
    ...parts.flatMap((part) => [`--${boundary}`, ...part]),
    `--${boundary}--`,
  ];
}

/** Headers and base64 content of one attached file. */
function buildAttachmentPart({ fileName, contentType, content }: MailAttachment): string[] {
  const encodedLines = content.toString("base64").match(new RegExp(`.{1,${BASE64_LINE_LENGTH}}`, "g")) ?? [];
  return [
    `Content-Type: ${contentType}; name="${fileName}"`,
    `Content-Disposition: attachment; filename="${fileName}"`,
    "Content-Transfer-Encoding: base64",
    "",
    ...encodedLines,
  ];
}

/** RFC 2047 encoded-word for non-ASCII subjects; ASCII subjects pass through. */
function encodeHeaderValue(value: string): string {
  const isAscii = /^[\x00-\x7f]*$/.test(value);
  return isAscii ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}
