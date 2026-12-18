import { readFile, stat } from "node:fs/promises";
import { basename, extname, isAbsolute, join } from "node:path";
import { isSafeAttachmentName, type MailAttachment } from "../gmail/mime";

/**
 * The resume PDF attached to every application. It is configured with
 * `RESUME_PATH` in `.env`; when that is empty, emails go out without a file.
 * When it is set but the file is unusable, sending is refused instead of
 * silently dropping the attachment.
 */

/** Raised when `RESUME_PATH` is set but the file cannot be attached. */
export class ResumeAttachmentError extends Error {}

/** Keeps the whole Gmail request well under its size limit. */
const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const PDF_CONTENT_TYPE = "application/pdf";

/** What the UI shows about the attachment. Never includes the file's contents. */
export type ResumeStatus = { isConfigured: boolean; fileName: string | null; sizeBytes: number | null; problem: string | null };

/** Absolute resume path from `RESUME_PATH`, or null when no resume should be attached. */
export function getResumePath(): string | null {
  const configured = process.env.RESUME_PATH?.trim();
  if (!configured) return null;
  // The path comes from .env at runtime, so the bundler must not try to trace it.
  return isAbsolute(configured) ? configured : join(/*turbopackIgnore: true*/ process.cwd(), configured);
}

/** The attached file's name and size, or the reason it cannot be attached. */
export async function readResumeStatus(): Promise<ResumeStatus> {
  const path = getResumePath();
  if (!path) return { isConfigured: false, fileName: null, sizeBytes: null, problem: null };
  try {
    return { isConfigured: true, fileName: basename(path), sizeBytes: await checkResumeFile(path), problem: null };
  } catch (error) {
    if (!(error instanceof ResumeAttachmentError)) throw error;
    return { isConfigured: true, fileName: basename(path), sizeBytes: null, problem: error.message };
  }
}

/** The resume as an email attachment, or null when `RESUME_PATH` is empty. Throws `ResumeAttachmentError` when it is unusable. */
export async function loadResumeAttachment(): Promise<MailAttachment | null> {
  const path = getResumePath();
  if (!path) return null;
  await checkResumeFile(path);
  return { fileName: basename(path), contentType: PDF_CONTENT_TYPE, content: await readFile(path) };
}

/** Confirms the file is a PDF with a header-safe name, exists and fits the size limit. Returns its size. */
async function checkResumeFile(path: string): Promise<number> {
  if (extname(path).toLowerCase() !== ".pdf") throw new ResumeAttachmentError("RESUME_PATH must point to a .pdf file.");
  if (!isSafeAttachmentName(basename(path))) {
    throw new ResumeAttachmentError("Rename the resume file to use only letters, digits, spaces, dots, dashes and underscores.");
  }
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) throw new ResumeAttachmentError("Resume file not found. Check RESUME_PATH in .env.");
  if (info.size > MAX_RESUME_BYTES) throw new ResumeAttachmentError("Resume PDF is larger than 5 MB. Export a smaller file.");
  return info.size;
}
