import { prisma } from "../db";
import { UNLIMITED_DAILY_SENDS } from "../sending/send-limits";

/** Keys stored in the `AppSetting` key/value table. */
export const SETTING_KEYS = {
  dailySendCap: "dailySendCap",
  sendCooldownSeconds: "sendCooldownSeconds",
  workerHeartbeatAt: "workerHeartbeatAt",
} as const;

/** Safety limits on outgoing mail, independent of Gmail's own quotas. */
export type SendLimits = { dailySendCap: number; sendCooldownSeconds: number };

export const DEFAULT_SEND_LIMITS: SendLimits = { dailySendCap: UNLIMITED_DAILY_SENDS, sendCooldownSeconds: 0 };

/** Reads the send limits, using defaults for missing or corrupt values. */
export async function readSendLimits(): Promise<SendLimits> {
  const rows = await prisma.appSetting.findMany({
    where: { key: { in: [SETTING_KEYS.dailySendCap, SETTING_KEYS.sendCooldownSeconds] } },
  });
  const numberFor = (key: string, fallback: number) => {
    const value = Number(rows.find((row) => row.key === key)?.value);
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    dailySendCap: numberFor(SETTING_KEYS.dailySendCap, DEFAULT_SEND_LIMITS.dailySendCap),
    sendCooldownSeconds: numberFor(SETTING_KEYS.sendCooldownSeconds, DEFAULT_SEND_LIMITS.sendCooldownSeconds),
  };
}

/** Builds upsert operations for the send limits, to be run inside a caller's transaction. */
export function buildSendLimitWrites(limits: SendLimits) {
  return [
    upsertSettingOperation(SETTING_KEYS.dailySendCap, String(limits.dailySendCap)),
    upsertSettingOperation(SETTING_KEYS.sendCooldownSeconds, String(limits.sendCooldownSeconds)),
  ];
}

/** Records that the worker process is alive. Called on every worker tick. */
export async function recordWorkerHeartbeat(at: Date): Promise<void> {
  await upsertSettingOperation(SETTING_KEYS.workerHeartbeatAt, at.toISOString());
}

/** Last time the worker process reported in, or null if it never ran. */
export async function readWorkerHeartbeat(): Promise<Date | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: SETTING_KEYS.workerHeartbeatAt } });
  const heartbeat = row ? new Date(row.value) : null;
  return heartbeat && !Number.isNaN(heartbeat.getTime()) ? heartbeat : null;
}

function upsertSettingOperation(key: string, value: string) {
  return prisma.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}
