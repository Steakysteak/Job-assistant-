import { describe, expect, it, vi } from "vitest";
import type { AlertMailbox } from "../src/lib/gmail/alert-reader";
import { computeNextPollAt, isPollDue, isWorkerAlive, shouldPollIngestion } from "../src/lib/ingestion/poll-schedule";
import { retryTransientFailures } from "../src/lib/retry/retry-transient";
import { importNewAlertMessages, type AlertStore } from "../src/worker/sources/import-alert-messages";

describe("worker pause/resume and scheduling", () => {
  const now = new Date("2026-12-17T10:00:00Z");

  it("polls only when ingestion is enabled and not paused", () => {
    expect(shouldPollIngestion(null)).toBe(false);
    expect(shouldPollIngestion({ isEnabled: false, isPaused: false })).toBe(false);
    expect(shouldPollIngestion({ isEnabled: true, isPaused: true })).toBe(false);
    expect(shouldPollIngestion({ isEnabled: true, isPaused: false })).toBe(true);
  });

  it("is due when unscheduled or past the next poll time, and resumes immediately", () => {
    expect(isPollDue({ isEnabled: true, isPaused: false, nextPollAt: null }, now)).toBe(true);
    expect(isPollDue({ isEnabled: true, isPaused: false, nextPollAt: new Date(now.getTime() + 1000) }, now)).toBe(false);
    expect(isPollDue({ isEnabled: true, isPaused: true, nextPollAt: null }, now)).toBe(false);
    expect(computeNextPollAt(now, 5).toISOString()).toBe("2026-12-17T10:05:00.000Z");
  });

  it("reports the worker process dead when its heartbeat is stale", () => {
    expect(isWorkerAlive(new Date(now.getTime() - 30_000), now)).toBe(true);
    expect(isWorkerAlive(new Date(now.getTime() - 10 * 60_000), now)).toBe(false);
    expect(isWorkerAlive(null, now)).toBe(false);
  });
});

describe("bounded retries", () => {
  it("retries transient errors with exponential backoff and then succeeds", async () => {
    const operation = vi.fn().mockRejectedValueOnce(new Error("reset")).mockRejectedValueOnce({ response: { status: 503 } }).mockResolvedValue("ok");
    const wait = vi.fn().mockResolvedValue(undefined);
    await expect(retryTransientFailures(operation, { wait })).resolves.toBe("ok");
    expect(wait.mock.calls.map(([milliseconds]) => milliseconds)).toEqual([1000, 2000]);
  });

  it("stops after the retry bound", async () => {
    const operation = vi.fn().mockRejectedValue(new Error("persistent"));
    await expect(retryTransientFailures(operation, { wait: async () => undefined })).rejects.toThrow("persistent");
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it("never retries permanent errors such as 400 or 401", async () => {
    const operation = vi.fn().mockRejectedValue({ response: { status: 400 } });
    await expect(retryTransientFailures(operation, { wait: async () => undefined })).rejects.toEqual({ response: { status: 400 } });
    expect(operation).toHaveBeenCalledTimes(1);
  });
});

describe("Gmail alert import", () => {
  function createFakes(knownIds: string[]) {
    const stored = new Set(knownIds);
    const mailbox: AlertMailbox = {
      listMessageIds: vi.fn().mockResolvedValue(["known", "new-1", "empty", "new-2"]),
      fetchMessage: vi.fn(async (messageId: string) => ({ messageId, text: messageId === "empty" ? " " : `Hiring Backend Developer ${messageId}` })),
    };
    const store: AlertStore = {
      hasMessage: vi.fn(async (messageId: string) => stored.has(messageId)),
      saveMessage: vi.fn(async (message) => { stored.add(message.messageId); }),
    };
    return { mailbox, store };
  }

  it("skips known messages without fetching them, and ignores empty alerts", async () => {
    const { mailbox, store } = createFakes(["known"]);
    const summary = await importNewAlertMessages(mailbox, "label:Jobs", store);
    expect(summary).toEqual({ listed: 4, imported: 2, skippedKnown: 1, skippedEmpty: 1 });
    expect(mailbox.fetchMessage).not.toHaveBeenCalledWith("known");
  });

  it("does not create a second lead when the same messages are polled again", async () => {
    const { mailbox, store } = createFakes(["known"]);
    await importNewAlertMessages(mailbox, "label:Jobs", store);
    const secondRun = await importNewAlertMessages(mailbox, "label:Jobs", store);
    expect(secondRun.imported).toBe(0);
    expect(store.saveMessage).toHaveBeenCalledTimes(2);
  });
});
