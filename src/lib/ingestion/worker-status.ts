import { readWorkerHeartbeat } from "../settings/app-settings";
import { getGmailIngestionState } from "./ingestion-state";
import { isWorkerAlive } from "./poll-schedule";

/** Everything the UI shows about background intake. No secrets, no message content. */
export async function getWorkerStatus(now = new Date()) {
  const [state, lastHeartbeatAt] = await Promise.all([getGmailIngestionState(), readWorkerHeartbeat()]);
  return {
    isEnabled: state.isEnabled,
    isPaused: state.isPaused,
    pollIntervalMinutes: state.pollIntervalMinutes,
    query: state.query,
    lastAttemptAt: state.lastAttemptAt,
    lastSuccessfulPollAt: state.lastSuccessfulPollAt,
    nextPollAt: state.nextPollAt,
    lastErrorSafe: state.lastErrorSafe,
    lastHeartbeatAt,
    isProcessRunning: isWorkerAlive(lastHeartbeatAt, now),
  };
}
