import type { SendLimits } from "../settings/app-settings";

/** Facts about recent sending needed to enforce the safety limits. */
export type RecentSendActivity = { sentToday: number; lastSentAt: Date | null };

/**
 * Returns a user-facing reason when the daily cap or the cooldown blocks
 * sending right now, or null when sending is allowed.
 */
export function findRateLimitViolation(limits: SendLimits, activity: RecentSendActivity, now: Date): string | null {
  if (activity.sentToday >= limits.dailySendCap) {
    return `The daily send cap of ${limits.dailySendCap} has been reached. Try again tomorrow or raise it in Settings.`;
  }
  if (!activity.lastSentAt) return null;
  const secondsSinceLastSend = (now.getTime() - activity.lastSentAt.getTime()) / 1000;
  const secondsToWait = Math.ceil(limits.sendCooldownSeconds - secondsSinceLastSend);
  return secondsToWait > 0 ? `Please wait ${secondsToWait} more second(s) for the send cooldown.` : null;
}
