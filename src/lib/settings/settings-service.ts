import { z } from "zod";
import { prisma } from "../db";
import {
  buildIngestionConfigWrite,
  getGmailIngestionState,
  MAX_POLL_INTERVAL_MINUTES,
  MIN_POLL_INTERVAL_MINUTES,
} from "../ingestion/ingestion-state";
import { buildSendLimitWrites, readSendLimits } from "./app-settings";

/**
 * Settings editable on the Settings page. The Gmail query must stay narrow:
 * either a dedicated label, or a sender plus subject filter.
 */
export const settingsInputSchema = z.object({
  dailySendCap: z.number().int().min(0).max(10000),
  sendCooldownSeconds: z.number().int().min(0).max(3600),
  ingestionEnabled: z.boolean(),
  query: z.string().trim().min(8).max(300).refine(
    (query) => query.includes("label:") || (query.includes("from:") && query.includes("subject:")),
    "Use a Gmail label or both a sender and subject filter.",
  ),
  pollIntervalMinutes: z.number().int().min(MIN_POLL_INTERVAL_MINUTES).max(MAX_POLL_INTERVAL_MINUTES),
});
export type SettingsInput = z.infer<typeof settingsInputSchema>;

/** Current values of every setting shown on the Settings page. */
export async function readSettings(): Promise<SettingsInput> {
  const [limits, ingestion] = await Promise.all([readSendLimits(), getGmailIngestionState()]);
  return {
    ...limits,
    ingestionEnabled: ingestion.isEnabled,
    query: ingestion.query,
    pollIntervalMinutes: ingestion.pollIntervalMinutes,
  };
}

/** Saves all settings atomically. */
export async function saveSettings(input: SettingsInput): Promise<void> {
  const { dailySendCap, sendCooldownSeconds, ingestionEnabled, query, pollIntervalMinutes } = input;
  await prisma.$transaction([
    ...buildSendLimitWrites({ dailySendCap, sendCooldownSeconds }),
    buildIngestionConfigWrite({ isEnabled: ingestionEnabled, query, pollIntervalMinutes }),
  ]);
}
