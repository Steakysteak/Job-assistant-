import type { EmailTemplate } from "@prisma/client";
import { prisma } from "../db";
import { SEND_STATUSES_BLOCKING_RESEND } from "../domain/enums";
import type { SafeSendFailure } from "../gmail/send-error";
import { getAppTimeZone, startOfDayInTimeZone } from "../time/start-of-day";
import type { PriorApplication } from "./duplicate-check";
import type { RecentSendActivity } from "./send-limits";

/** Raised when another send for the same opportunity is already pending or done. */
export class SendAlreadyInProgressError extends Error {}

/** Earlier attempts to this recipient that were sent or might have been. */
export async function findPriorApplicationsTo(recipientEmail: string): Promise<PriorApplication[]> {
  return prisma.emailSend.findMany({
    where: { recipientEmail, status: { in: ["SENT", "UNKNOWN"] } },
    select: { opportunityId: true, recipientEmail: true, opportunity: { select: { company: true, jobTitle: true } } },
  });
}

/** Sends confirmed today (in the app time zone) and the most recent send time. */
export async function readRecentSendActivity(now: Date): Promise<RecentSendActivity> {
  const dayStart = startOfDayInTimeZone(now, getAppTimeZone());
  const [sentToday, lastSent] = await Promise.all([
    prisma.emailSend.count({ where: { status: "SENT", sentAt: { gte: dayStart } } }),
    prisma.emailSend.findFirst({ where: { status: "SENT" }, orderBy: { sentAt: "desc" }, select: { sentAt: true } }),
  ]);
  return { sentToday, lastSentAt: lastSent?.sentAt ?? null };
}

/**
 * Records a PENDING attempt with exact subject/body snapshots before Gmail is
 * called. The insert and the "no other active attempt" check share one
 * transaction. SQLite serialises writers, so a double click cannot create
 * two attempts that both reach Gmail.
 */
export async function claimSendAttempt(opportunityId: string, recipientEmail: string, template: EmailTemplate) {
  return prisma.$transaction(async (transaction) => {
    const attempt = await transaction.emailSend.create({
      data: {
        opportunityId,
        recipientEmail,
        templateId: template.id,
        subjectSnapshot: template.subject,
        bodySnapshot: template.body,
        status: "PENDING",
      },
    });
    const activeAttempts = await transaction.emailSend.count({
      where: { opportunityId, status: { in: SEND_STATUSES_BLOCKING_RESEND } },
    });
    if (activeAttempts > 1) throw new SendAlreadyInProgressError("A send for this opportunity is already pending, sent or uncertain.");
    return attempt;
  });
}

/** Marks the attempt and the opportunity SENT with Gmail's message ID. */
export async function recordSendSuccess(attemptId: string, opportunityId: string, recipientEmail: string, gmailMessageId: string) {
  await prisma.$transaction([
    prisma.emailSend.update({ where: { id: attemptId }, data: { status: "SENT", gmailMessageId, sentAt: new Date() } }),
    prisma.opportunity.update({ where: { id: opportunityId }, data: { recipientEmail, status: "SENT" } }),
  ]);
}

/**
 * Stores a failed or uncertain outcome. Only a definite failure moves the
 * opportunity to FAILED. An uncertain one stays blocked until the user resolves it.
 */
export async function recordSendFailure(attemptId: string, opportunityId: string, recipientEmail: string, failure: SafeSendFailure) {
  await prisma.$transaction([
    prisma.emailSend.update({
      where: { id: attemptId },
      data: { status: failure.status, errorCode: failure.errorCode, errorMessageSafe: failure.message },
    }),
    ...(failure.status === "FAILED"
      ? [prisma.opportunity.update({ where: { id: opportunityId }, data: { recipientEmail, status: "FAILED" } })]
      : []),
  ]);
}
