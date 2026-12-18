import { describe, expect, it } from "vitest";
import { buildRawMessage, validateMailHeaders } from "../src/lib/gmail/mime";
import { extractMessageText, findLinkedInUrl } from "../src/lib/gmail/message-text";
import { GmailConnectionError } from "../src/lib/gmail/oauth";
import { classifySendFailure } from "../src/lib/gmail/send-error";
import { isTrustedLocalMutation } from "../src/lib/security/local-request";
import { findUnresolvedPlaceholders, isTemplateConfigured } from "../src/lib/templates/placeholders";
import { splitBoldSegments, stripBoldMarkers } from "../src/lib/templates/rich-text";

describe("MIME construction", () => {
  it("rejects recipient and subject header injection", () => {
    expect(() => validateMailHeaders("person@example.com\r\nBcc: other@example.com", "Hello")).toThrow();
    expect(() => validateMailHeaders("person@example.com", "Hello\nBcc: other@example.com")).toThrow();
    expect(() => validateMailHeaders("not-an-email", "Hello")).toThrow();
  });

  it("builds a base64url message whose body is the exact saved text", () => {
    const raw = buildRawMessage("person@example.com", "Application", "Hello\nExact body");
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    expect(raw).not.toMatch(/[+/=]/);
    expect(decoded).toContain("To: person@example.com\r\nSubject: Application\r\nMIME-Version: 1.0");
    expect(decoded).toContain("Content-Type: text/plain; charset=UTF-8");
    expect(decoded.endsWith("\r\n\r\nHello\r\nExact body")).toBe(true);
  });

  it("adds the resume as a base64 attachment after the unchanged text body", () => {
    const attachment = { fileName: "Candidate_Resume.pdf", contentType: "application/pdf", content: Buffer.from("%PDF-1.4 resume") };
    const decoded = Buffer.from(buildRawMessage("person@example.com", "Application", "Hello\nBody", attachment), "base64url").toString("utf8");
    expect(decoded).toMatch(/Content-Type: multipart\/mixed; boundary="job-assistant-[\w-]+"/);
    expect(decoded).toContain("Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\nHello\r\nBody\r\n--");
    expect(decoded).toContain('Content-Disposition: attachment; filename="Candidate_Resume.pdf"');
    expect(decoded).toContain(Buffer.from("%PDF-1.4 resume").toString("base64"));
    expect(decoded.trimEnd()).toMatch(/--job-assistant-[\w-]+--$/);
  });

  it("sends **bold** as HTML with a plain-text twin that has no markers", () => {
    const decoded = Buffer.from(buildRawMessage("a@example.com", "Application", "Notice: **Immediate joiner**\nSee https://github.com/x."), "base64url").toString("utf8");
    expect(decoded).toMatch(/Content-Type: multipart\/alternative; boundary="job-assistant-[\w-]+"/);
    expect(decoded).toContain("Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\nNotice: Immediate joiner\r\n");
    expect(decoded).toContain("<strong>Immediate joiner</strong>");
    expect(decoded).toContain('<a href="https://github.com/x">https://github.com/x</a>.');
  });

  it("escapes HTML in the body so template text cannot inject markup", () => {
    const decoded = Buffer.from(buildRawMessage("a@example.com", "Application", "**<b>x</b>** & <script>"), "base64url").toString("utf8");
    expect(decoded).toContain("<strong>&lt;b&gt;x&lt;/b&gt;</strong> &amp; &lt;script&gt;");
    expect(decoded.slice(decoded.indexOf("text/html"))).not.toContain("<script>");
  });

  it("refuses attachment names that could break the MIME headers", () => {
    const attachment = { fileName: 'cv".pdf\r\nBcc: x@example.com', contentType: "application/pdf", content: Buffer.from("x") };
    expect(() => buildRawMessage("person@example.com", "Application", "Body", attachment)).toThrow();
  });

  it("encodes non-ASCII subjects as RFC 2047 words", () => {
    const decoded = Buffer.from(buildRawMessage("a@example.com", "Candidature – Développeur", "x"), "base64url").toString("utf8");
    expect(decoded).toMatch(/Subject: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=/);
  });
});

describe("template placeholders", () => {
  it("blocks every unresolved placeholder and allows finished text", () => {
    expect(findUnresolvedPlaceholders("Apply {{ REPLACE_ME }}", "Hi [YOUR NAME] [add resume link]")).toHaveLength(3);
    expect(isTemplateConfigured("Application", "Exact saved text")).toBe(true);
  });
});

describe("send failure classification", () => {
  it("asks to reconnect for auth failures, including revoked refresh tokens", () => {
    expect(classifySendFailure(new GmailConnectionError("x")).errorCode).toBe("GMAIL_RECONNECT_REQUIRED");
    expect(classifySendFailure({ response: { status: 401 } }).status).toBe("FAILED");
    expect(classifySendFailure({ response: { status: 400, data: { error: "invalid_grant" } } }).errorCode).toBe("GMAIL_RECONNECT_REQUIRED");
  });

  it("treats definite pre-connection errors as failed", () => {
    expect(classifySendFailure({ code: "ENOTFOUND" }).status).toBe("FAILED");
  });

  it("treats resets and Gmail 5xx as uncertain so they are never retried blindly", () => {
    expect(classifySendFailure(new Error("socket hang up")).status).toBe("UNKNOWN");
    expect(classifySendFailure({ response: { status: 503 } }).status).toBe("UNKNOWN");
  });
});

describe("Gmail alert text", () => {
  it("prefers text/plain and falls back to sanitized HTML", () => {
    const encode = (value: string) => Buffer.from(value).toString("base64url");
    const htmlOnly = { mimeType: "multipart/alternative", parts: [{ mimeType: "text/html", body: { data: encode("<p>Hiring <b>React</b> dev</p><script>alert(1)</script>") } }] };
    expect(extractMessageText(htmlOnly)).toContain("Hiring React dev");
    expect(extractMessageText(htmlOnly)).not.toContain("<script>");
    const both = { parts: [{ mimeType: "text/plain", body: { data: encode("plain version") } }, ...htmlOnly.parts] };
    expect(extractMessageText(both)).toBe("plain version");
  });

  it("finds only https LinkedIn links", () => {
    expect(findLinkedInUrl("see https://www.linkedin.com/jobs/view/123?x=1 now")).toBe("https://www.linkedin.com/jobs/view/123?x=1");
    expect(findLinkedInUrl("http://evil.example/linkedin.com")).toBeUndefined();
  });
});

describe("local request guard", () => {
  it("rejects cross-origin and non-loopback state-changing requests", () => {
    const local = "http://127.0.0.1:3000/api/settings";
    expect(isTrustedLocalMutation(new Request(local, { headers: { origin: "https://attacker.example" } }))).toBe(false);
    expect(isTrustedLocalMutation(new Request("http://rebind.attacker.example:3000/api/settings"))).toBe(false);
    expect(isTrustedLocalMutation(new Request(local, { headers: { origin: "http://127.0.0.1:3000" } }))).toBe(true);
  });
});

describe("template bold markers", () => {
  it("splits bold runs and leaves unmatched asterisks as plain text", () => {
    expect(splitBoldSegments("a **b** c")).toEqual([{ text: "a ", isBold: false }, { text: "b", isBold: true }, { text: " c", isBold: false }]);
    expect(stripBoldMarkers("Notice: **Immediate joiner**")).toBe("Notice: Immediate joiner");
    expect(splitBoldSegments("only ** one marker")).toEqual([{ text: "only ** one marker", isBold: false }]);
  });
});
