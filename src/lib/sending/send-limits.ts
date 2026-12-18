import type { SendLimits } from "../settings/app-settings";

/** A daily cap of 0 means no daily limit. */
export const UNLIMITED_DAILY_SENDS = 0;

/** True when a daily cap is set. Safe to call from the browser. */
export function hasDailySendCap(limits: Pick<SendLimits, "dailySendCap">): boolean {
  return limits.dailySendCap !== UNLIMITED_DAILY_SENDS;
}

/** Facts about recent sending needed to enforce the safety limits. */
export type RecentSendActivity = { sentToday: number; lastSentAt: Date | null };

/**
 * Returns a user-facing reason when the daily cap (unless set to 0) or the cooldown blocks
 * sending right now, or null when sending is allowed.
 */
export function findRateLimitViolation(limits: SendLimits, activity: RecentSendActivity, now: Date): string | null {
  if (hasDailySendCap(limits) && activity.sentToday >= limits.dailySendCap) {
    return `The daily send cap of ${limits.dailySendCap} has been reached. Try again tomorrow or raise it in Settings.`;
  }
  if (!activity.lastSentAt) return null;
  const secondsSinceLastSend = (now.getTime() - activity.lastSentAt.getTime()) / 1000;
  const secondsToWait = Math.ceil(limits.sendCooldownSeconds - secondsSinceLastSend);
  return secondsToWait > 0 ? `Please wait ${secondsToWait} more second(s) for the send cooldown.` : null;
}
