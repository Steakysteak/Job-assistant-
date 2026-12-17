import { createHash } from "node:crypto";
import { classifyRole, type Classification } from "../classifier/classify-role";
import { extractEmails } from "../parser/extract-emails";
import { extractJobDetails, type JobDetails } from "../parser/extract-job-details";

/** Everything the rules engine learns from one post. Pure data, nothing stored yet. */
export type AnalyzedPost = {
  details: JobDetails;
  emails: string[];
  classification: Classification;
  contentHash: string;
};

/** Runs extraction and classification on untrusted post text. Deterministic, offline, no LLM. */
export function analyzePost(rawText: string): AnalyzedPost {
  const details = extractJobDetails(rawText);
  return {
    details,
    emails: extractEmails(rawText),
    classification: classifyRole(rawText, details.jobTitle),
    contentHash: hashPostContent(rawText),
  };
}

/** SHA-256 of the trimmed text, used to spot the same post pasted twice. */
export function hashPostContent(rawText: string): string {
  return createHash("sha256").update(rawText.trim()).digest("hex");
}
