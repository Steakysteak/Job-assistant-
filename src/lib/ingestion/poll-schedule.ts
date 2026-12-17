/** How often the worker wakes up to check state, record a heartbeat and poll when due. */
export const WORKER_TICK_MS = 30_000;

/** A heartbeat older than this means the worker process is not running. */
export const WORKER_HEARTBEAT_STALE_MS = 3 * WORKER_TICK_MS;

/** The ingestion fields that decide whether polling may happen. */
export type PollState = { isEnabled: boolean; isPaused: boolean; nextPollAt?: Date | null };

/** Polling is allowed only when the user enabled ingestion and has not paused it. */
export function shouldPollIngestion(state: PollState | null): boolean {
  return Boolean(state?.isEnabled && !state.isPaused);
}

/** True when polling is allowed and the scheduled time has arrived (or none is set). */
export function isPollDue(state: PollState | null, now: Date): boolean {
  if (!state || !shouldPollIngestion(state)) return false;
  return !state.nextPollAt || state.nextPollAt.getTime() <= now.getTime();
}

/** The next poll time, `intervalMinutes` after `from`. */
export function computeNextPollAt(from: Date, intervalMinutes: number): Date {
  return new Date(from.getTime() + intervalMinutes * 60_000);
}

/** True when the worker reported in recently enough to be considered running. */
export function isWorkerAlive(lastHeartbeatAt: Date | null, now: Date): boolean {
  return Boolean(lastHeartbeatAt && now.getTime() - lastHeartbeatAt.getTime() <= WORKER_HEARTBEAT_STALE_MS);
}
