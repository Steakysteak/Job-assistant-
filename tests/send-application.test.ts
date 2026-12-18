import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Integration test of the send route → send service → repository path with an
 * in-memory Prisma double and a mocked Gmail client. No real email is sent.
 */
const mocks = vi.hoisted(() => ({
  opportunityFindUnique: vi.fn(),
  opportunityUpdate: vi.fn(),
  templateFindUnique: vi.fn(),
  sendFindMany: vi.fn(),
  sendCount: vi.fn(),
  sendFindFirst: vi.fn(),
  sendCreate: vi.fn(),
  sendUpdate: vi.fn(),
  settingFindMany: vi.fn(),
  sendGmailMessage: vi.fn(),
}));

vi.mock("../src/lib/db", () => {
  const prisma = {
    opportunity: { findUnique: mocks.opportunityFindUnique, update: mocks.opportunityUpdate },
    emailTemplate: { findUnique: mocks.templateFindUnique },
    emailSend: { findMany: mocks.sendFindMany, count: mocks.sendCount, findFirst: mocks.sendFindFirst, create: mocks.sendCreate, update: mocks.sendUpdate },
    appSetting: { findMany: mocks.settingFindMany },
    /** Runs callback transactions against the same double; array transactions resolve each op. */
    $transaction: vi.fn(async (operations: unknown) =>
      typeof operations === "function" ? operations(prisma) : Promise.all(operations as Promise<unknown>[])),
  };
  return { prisma };
});
vi.mock("../src/lib/gmail/send", () => ({ sendGmailMessage: mocks.sendGmailMessage }));

import { POST } from "../src/app/api/opportunities/[id]/send/route";

const opportunity = {
  id: "opportunity-1",
  company: "Taglynk",
  jobTitle: "Senior Developer",
  category: "FULL_STACK",
  status: "READY",
  recipientEmail: "recruiter@example.com",
  allExtractedEmails: JSON.stringify(["recruiter@example.com"]),
};
const template = {
  id: "template-1",
  category: "FULL_STACK",
  name: "Full Stack application",
  subject: "Application for Senior Developer",
  body: "Hello,\nI am applying for this role.\nRegards,\nA. Candidate",
  isActive: true,
};

function sendRequest(overrides: Record<string, unknown> = {}, origin = "http://127.0.0.1:3000") {
  return new Request("http://127.0.0.1:3000/api/opportunities/opportunity-1/send", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ recipientEmail: "recruiter@example.com", templateId: template.id, subjectSnapshot: template.subject, bodySnapshot: template.body, confirmed: true, ...overrides }),
  });
}

async function send(overrides: Record<string, unknown> = {}, origin?: string) {
  const response = await POST(sendRequest(overrides, origin), { params: Promise.resolve({ id: opportunity.id }) });
  return { status: response.status, body: await response.json() };
}

describe("sending an application with mocked Gmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.RESUME_PATH;
    mocks.opportunityFindUnique.mockResolvedValue(opportunity);
    mocks.templateFindUnique.mockResolvedValue(template);
    mocks.sendFindMany.mockResolvedValue([]);
    mocks.sendCount.mockResolvedValue(0);
    mocks.sendFindFirst.mockResolvedValue(null);
    mocks.settingFindMany.mockResolvedValue([]);
    mocks.sendCreate.mockResolvedValue({ id: "attempt-1" });
    mocks.sendUpdate.mockResolvedValue({});
    mocks.opportunityUpdate.mockResolvedValue({});
    mocks.sendGmailMessage.mockResolvedValue("gmail-message-123");
    // The claim transaction counts active attempts after inserting its own.
    mocks.sendCount.mockImplementation(async ({ where }: { where: { opportunityId?: string } }) => (where.opportunityId ? 1 : 0));
  });

  it("records PENDING first and SENT only after Gmail returns a message ID", async () => {
    const result = await send();
    expect(result).toEqual({ status: 200, body: { status: "SENT", gmailMessageId: "gmail-message-123" } });
    expect(mocks.sendCreate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "PENDING", subjectSnapshot: template.subject, bodySnapshot: template.body }) }));
    expect(mocks.sendGmailMessage).toHaveBeenCalledWith("recruiter@example.com", template.subject, template.body, null);
    expect(mocks.sendUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "SENT", gmailMessageId: "gmail-message-123" }) }));
  });

  it("attaches the resume PDF named by RESUME_PATH", async () => {
    const resumePath = join(mkdtempSync(join(tmpdir(), "resume-")), "Candidate_Resume.pdf");
    writeFileSync(resumePath, "%PDF-1.4 test");
    process.env.RESUME_PATH = resumePath;
    expect((await send()).status).toBe(200);
    expect(mocks.sendGmailMessage).toHaveBeenCalledWith("recruiter@example.com", template.subject, template.body,
      expect.objectContaining({ fileName: "Candidate_Resume.pdf", contentType: "application/pdf" }));
  });

  it("refuses to send without the resume when RESUME_PATH points to a missing file", async () => {
    process.env.RESUME_PATH = join(tmpdir(), "does-not-exist", "Resume.pdf");
    const result = await send();
    expect(result.status).toBe(400);
    expect(result.body.error).toMatch(/Resume file not found/);
    expect(mocks.sendCreate).not.toHaveBeenCalled();
    expect(mocks.sendGmailMessage).not.toHaveBeenCalled();
  });

  it("requires the explicit confirmation flag", async () => {
    expect((await send({ confirmed: false })).status).toBe(400);
    expect(mocks.sendGmailMessage).not.toHaveBeenCalled();
  });

  it("rejects cross-site requests", async () => {
    expect((await send({}, "https://attacker.example")).status).toBe(403);
  });

  it("blocks an exact prior application without calling Gmail and points to it", async () => {
    mocks.sendFindMany.mockResolvedValue([{ opportunityId: "existing", recipientEmail: "recruiter@example.com", opportunity: { company: "Taglynk", jobTitle: "Senior Developer" } }]);
    const result = await send();
    expect(result.status).toBe(409);
    expect(result.body.existingOpportunityId).toBe("existing");
    expect(mocks.sendGmailMessage).not.toHaveBeenCalled();
  });

  it("asks for confirmation when the same recipient got a different role, then allows it", async () => {
    mocks.sendFindMany.mockResolvedValue([{ opportunityId: "other", recipientEmail: "recruiter@example.com", opportunity: { company: "Other", jobTitle: "QA" } }]);
    expect((await send()).body.warning).toMatch(/prior application/);
    expect((await send({ allowSimilarDuplicate: true })).status).toBe(200);
  });

  it("refuses a recipient that was not extracted from the post", async () => {
    expect((await send({ recipientEmail: "someone-else@example.com" })).status).toBe(400);
    expect(mocks.sendGmailMessage).not.toHaveBeenCalled();
  });

  it("refuses templates with placeholders", async () => {
    const unfinished = { ...template, body: "Hi [YOUR NAME]" };
    mocks.templateFindUnique.mockResolvedValue(unfinished);
    expect((await send({ bodySnapshot: unfinished.body })).status).toBe(400);
  });

  it("requires a fresh confirmation if the template changed after preview", async () => {
    expect((await send({ subjectSnapshot: "Old subject" })).status).toBe(409);
    expect(mocks.sendGmailMessage).not.toHaveBeenCalled();
  });

  it("enforces the daily cap before claiming an attempt", async () => {
    mocks.settingFindMany.mockResolvedValue([{ key: "dailySendCap", value: "1" }]);
    mocks.sendCount.mockResolvedValue(1);
    expect((await send()).status).toBe(429);
    expect(mocks.sendCreate).not.toHaveBeenCalled();
  });

  it("refuses a second concurrent attempt for the same opportunity", async () => {
    mocks.sendCount.mockImplementation(async ({ where }: { where: { opportunityId?: string } }) => (where.opportunityId ? 2 : 0));
    expect((await send()).status).toBe(409);
    expect(mocks.sendGmailMessage).not.toHaveBeenCalled();
  });

  it("stores a Gmail API rejection as FAILED", async () => {
    mocks.sendGmailMessage.mockRejectedValue({ response: { status: 400 } });
    const result = await send();
    expect(result.status).toBe(502);
    expect(mocks.opportunityUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "FAILED" }) }));
  });

  it("stores an uncertain network outcome as UNKNOWN and never reports it as sent", async () => {
    mocks.sendGmailMessage.mockRejectedValue(new Error("connection reset"));
    const result = await send();
    expect(result).toMatchObject({ status: 202, body: { status: "UNKNOWN" } });
    expect(mocks.sendUpdate).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "UNKNOWN" }) }));
    expect(mocks.opportunityUpdate).not.toHaveBeenCalled();
  });
});
