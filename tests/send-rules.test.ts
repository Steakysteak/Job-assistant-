import { describe, expect, it } from "vitest";
import { buildSetupChecklist } from "../src/lib/dashboard/setup-checklist";
import { buildHistoryCsv } from "../src/lib/opportunities/history-csv";
import { deriveReviewStatus } from "../src/lib/opportunities/review-status";
import { listSendBlockers } from "../src/lib/review/send-readiness";
import { findPriorApplication } from "../src/lib/sending/duplicate-check";
import { findRateLimitViolation } from "../src/lib/sending/send-limits";
import { startOfDayInTimeZone } from "../src/lib/time/start-of-day";
import type { EmailTemplate, GmailStatus, OpportunityDetail, ReviewDraft } from "../src/types/api";

describe("duplicate detection", () => {
  const prior = [{ opportunityId: "prior", recipientEmail: "PERSON@example.com", opportunity: { company: "Acme, Inc.", jobTitle: "Senior Developer" } }];

  it("blocks the same recipient, company and role after normalisation", () => {
    expect(findPriorApplication(prior, { recipientEmail: "person@example.com", company: "acme inc", jobTitle: "Senior  Developer" }))
      .toEqual({ kind: "exact", opportunityId: "prior" });
  });

  it("warns for the same recipient with a different role and allows new recipients", () => {
    expect(findPriorApplication(prior, { recipientEmail: "person@example.com", company: "Other", jobTitle: "Frontend Engineer" })?.kind).toBe("same-recipient");
    expect(findPriorApplication(prior, { recipientEmail: "new@example.com", company: "Acme", jobTitle: "Senior Developer" })).toBeNull();
  });
});

describe("send rate limits", () => {
  const limits = { dailySendCap: 2, sendCooldownSeconds: 30 };
  const now = new Date("2026-12-17T10:00:00Z");

  it("enforces the daily cap and the cooldown", () => {
    expect(findRateLimitViolation(limits, { sentToday: 2, lastSentAt: null }, now)).toMatch(/daily send cap/);
    expect(findRateLimitViolation(limits, { sentToday: 1, lastSentAt: new Date(now.getTime() - 10_000) }, now)).toMatch(/20 more second/);
    expect(findRateLimitViolation(limits, { sentToday: 1, lastSentAt: new Date(now.getTime() - 31_000) }, now)).toBeNull();
  });

  it("treats a daily cap of 0 as unlimited but still applies the cooldown", () => {
    const unlimited = { dailySendCap: 0, sendCooldownSeconds: 30 };
    expect(findRateLimitViolation(unlimited, { sentToday: 500, lastSentAt: null }, now)).toBeNull();
    expect(findRateLimitViolation(unlimited, { sentToday: 500, lastSentAt: new Date(now.getTime() - 10_000) }, now)).toMatch(/cooldown/);
  });

  it("computes the day boundary in the configured time zone", () => {
    expect(startOfDayInTimeZone(new Date("2026-12-17T20:00:00Z"), "Asia/Kolkata").toISOString()).toBe("2026-12-17T18:30:00.000Z");
    expect(startOfDayInTimeZone(new Date("2026-12-17T03:00:00Z"), "America/New_York").toISOString()).toBe("2026-12-16T05:00:00.000Z");
  });
});

describe("review status and send blockers", () => {
  it("derives READY only with a category and an extracted recipient", () => {
    expect(deriveReviewStatus({ category: "NEEDS_REVIEW", recipientEmail: "a@x.io", extractedEmails: ["a@x.io"] })).toBe("NEEDS_REVIEW");
    expect(deriveReviewStatus({ category: "BACKEND", recipientEmail: "typed@x.io", extractedEmails: ["a@x.io"] })).toBe("PENDING_REVIEW");
    expect(deriveReviewStatus({ category: "BACKEND", recipientEmail: "A@x.io", extractedEmails: ["a@x.io"] })).toBe("READY");
  });

  it("explains every reason Send is disabled, including unfinished templates", () => {
    const opportunity = { status: "PENDING_REVIEW", allExtractedEmails: [], sends: [] } as unknown as OpportunityDetail;
    const draft = { recipientEmail: null, category: "NEEDS_REVIEW" } as ReviewDraft;
    const template = { isActive: true, configured: false, unresolvedPlaceholders: ["[YOUR NAME]"] } as EmailTemplate;
    const resume = { isConfigured: true, fileName: "Resume.pdf", sizeBytes: null, problem: "Resume file not found. Check RESUME_PATH in .env." };
    const blockers = listSendBlockers({ opportunity, draft, template, gmail: { connected: false } as GmailStatus, resume });
    expect(blockers).toEqual([
      expect.stringMatching(/No email address/),
      expect.stringMatching(/Choose a category/),
      expect.stringMatching(/\[YOUR NAME\]/),
      expect.stringMatching(/Connect Gmail/),
      expect.stringMatching(/Resume attachment: Resume file not found/),
    ]);
  });
});

describe("dashboard setup checklist", () => {
  it("marks required steps and points to where they are completed", () => {
    const steps = buildSetupChecklist({
      gmail: { isOAuthConfigured: true, connected: false, hasSendScope: false, hasReadScope: false, ingestionEnabled: false },
      worker: { isEnabled: false, isProcessRunning: false },
      templates: [{ name: "Frontend", configured: true, isActive: true }, { name: "Backend", configured: false, isActive: true }],
    });
    expect(steps.map((step) => [step.key, step.isDone])).toEqual([["oauth-env", true], ["gmail-connected", false], ["templates", false], ["worker", false]]);
    expect(steps[2].detail).toContain("Backend");
    expect(steps[3].isOptional).toBe(true);
  });
});

describe("CSV export", () => {
  it("quotes cells and neutralises spreadsheet formulas from untrusted text", () => {
    const csv = buildHistoryCsv([{
      createdAt: new Date("2026-01-01T00:00:00Z"), recipientEmail: "a@x.io", company: "=HYPERLINK(\"x\")", jobTitle: "Dev, \"Senior\"",
      category: "BACKEND", status: "SENT", sends: [{ status: "SENT", sentAt: new Date("2026-01-02T00:00:00Z"), gmailMessageId: "m1" }],
    } as never]);
    expect(csv.split("\r\n")[1]).toBe('"2026-01-01T00:00:00.000Z","a@x.io","\'=HYPERLINK(""x"")","Dev, ""Senior""","BACKEND","SENT","SENT","2026-01-02T00:00:00.000Z","m1"');
  });
});
