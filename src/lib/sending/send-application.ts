import type { EmailTemplate, Opportunity } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { validateMailHeaders, type MailAttachment } from "../gmail/mime";
import { sendGmailMessage } from "../gmail/send";
import { classifySendFailure } from "../gmail/send-error";
import { loadResumeAttachment, ResumeAttachmentError } from "../resume/resume-attachment";
import { readSendLimits } from "../settings/app-settings";
import { findPriorApplication } from "./duplicate-check";
import { findRateLimitViolation } from "./send-limits";
import { findSendBlocker } from "./send-preconditions";
import {
  claimSendAttempt,
  findPriorApplicationsTo,
  readRecentSendActivity,
  recordSendFailure,
  recordSendSuccess,
  SendAlreadyInProgressError,
} from "./send-repository";

/** Body of the send request. `confirmed: true` is set only by the confirmation dialog. */
export const sendRequestSchema = z.object({
  recipientEmail: z.string().trim().toLowerCase().email().max(254),
  templateId: z.string().min(1),
  subjectSnapshot: z.string().min(1).max(250),
  bodySnapshot: z.string().min(1).max(20000),
  confirmed: z.literal(true),
  allowSimilarDuplicate: z.boolean().default(false),
});
export type SendRequest = z.infer<typeof sendRequestSchema>;

/** Route-ready outcome: HTTP status plus JSON body. */
export type SendResult = { httpStatus: number; body: Record<string, unknown> };

/** Records the checks run against. */
type SendContext = { opportunity: Opportunity; template: EmailTemplate | null };

/**
 * Sends one reviewed application through Gmail after every safety check passes:
 * preconditions → duplicates → rate limits → resume attachment → atomic claim → Gmail → record outcome.
 */
export async function sendApplication(opportunityId: string, request: SendRequest): Promise<SendResult> {
  const context = await loadSendContext(opportunityId, request.templateId);
  if (!context) return refuse(404, "Opportunity not found.");

  const refusal = findPreconditionRefusal(context, request)
    ?? await findDuplicateRefusal(context.opportunity, request)
    ?? await findRateLimitRefusal();
  if (refusal) return refusal;
  const resume = await loadAttachmentOrRefusal();
  if ("refusal" in resume) return resume.refusal;

  // Preconditions guarantee the template exists from here on.
  const template = context.template!;
  try {
    const attempt = await claimSendAttempt(opportunityId, request.recipientEmail, template);
    return await deliverAndRecord(attempt.id, { opportunityId, recipientEmail: request.recipientEmail, template, attachment: resume.attachment });
  } catch (error) {
    if (error instanceof SendAlreadyInProgressError) return refuse(409, error.message);
    throw error;
  }
}

async function loadSendContext(opportunityId: string, templateId: string): Promise<SendContext | null> {
  const [opportunity, template] = await Promise.all([
    prisma.opportunity.findUnique({ where: { id: opportunityId } }),
    prisma.emailTemplate.findUnique({ where: { id: templateId } }),
  ]);
  return opportunity ? { opportunity, template } : null;
}

/** Opportunity/template state plus MIME header safety. */
function findPreconditionRefusal({ opportunity, template }: SendContext, request: SendRequest): SendResult | null {
  const blocker = findSendBlocker(opportunity, template, request);
  if (blocker) return refuse(blocker.httpStatus, blocker.message);
  try {
    validateMailHeaders(request.recipientEmail, template!.subject);
    return null;
  } catch (error) {
    return refuse(400, (error as Error).message);
  }
}

/** Blocks exact repeats; asks for an extra confirmation when only the recipient repeats. */
async function findDuplicateRefusal(opportunity: Opportunity, request: SendRequest): Promise<SendResult | null> {
  const duplicate = findPriorApplication(await findPriorApplicationsTo(request.recipientEmail), {
    recipientEmail: request.recipientEmail,
    company: opportunity.company,
    jobTitle: opportunity.jobTitle,
  });
  if (duplicate?.kind === "exact") {
    return refuse(409, "This recipient and opportunity already has a sent or uncertain send attempt.", {
      existingOpportunityId: duplicate.opportunityId,
    });
  }
  if (duplicate?.kind === "same-recipient" && !request.allowSimilarDuplicate) {
    return {
      httpStatus: 409,
      body: {
        warning: "This recipient has a prior application. Confirm that this is a different opportunity before sending.",
        existingOpportunityId: duplicate.opportunityId,
      },
    };
  }
  return null;
}

/** Daily cap and cooldown between sends. */
async function findRateLimitRefusal(): Promise<SendResult | null> {
  const now = new Date();
  const violation = findRateLimitViolation(await readSendLimits(), await readRecentSendActivity(now), now);
  return violation ? refuse(429, violation) : null;
}

/** Reads the resume before anything is claimed, so a missing file refuses the send instead of recording a failure. */
async function loadAttachmentOrRefusal(): Promise<{ attachment: MailAttachment | null } | { refusal: SendResult }> {
  try {
    return { attachment: await loadResumeAttachment() };
  } catch (error) {
    if (error instanceof ResumeAttachmentError) return { refusal: refuse(400, error.message) };
    throw error;
  }
}

/** One email ready for Gmail: who it goes to, the saved template and the optional resume. */
type OutgoingEmail = { opportunityId: string; recipientEmail: string; template: EmailTemplate; attachment: MailAttachment | null };

/**
 * Calls Gmail once (never retried) and stores whatever happened. Only the Gmail
 * call sits inside the try, so a DB error after a confirmed send is never
 * mistaken for a failed send.
 */
async function deliverAndRecord(attemptId: string, { opportunityId, recipientEmail, template, attachment }: OutgoingEmail): Promise<SendResult> {
  let gmailMessageId: string;
  try {
    gmailMessageId = await sendGmailMessage(recipientEmail, template.subject, template.body, attachment);
  } catch (error) {
    const failure = classifySendFailure(error);
    await recordSendFailure(attemptId, opportunityId, recipientEmail, failure);
    return { httpStatus: failure.status === "FAILED" ? 502 : 202, body: { status: failure.status, error: failure.message } };
  }
  await recordSendSuccess(attemptId, opportunityId, recipientEmail, gmailMessageId);
  return { httpStatus: 200, body: { status: "SENT", gmailMessageId } };
}

function refuse(httpStatus: number, message: string, extra: Record<string, unknown> = {}): SendResult {
  return { httpStatus, body: { error: message, ...extra } };
}
