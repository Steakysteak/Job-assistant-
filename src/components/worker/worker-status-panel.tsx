"use client";

import { Pause, Play } from "lucide-react";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import type { WorkerStatus } from "@/types/api";

/** One plain-language line describing what intake is doing right now. */
export function describeIntakeState(worker: WorkerStatus): { label: string; isHealthy: boolean } {
  if (!worker.isEnabled) return { label: "Off", isHealthy: false };
  if (!worker.isProcessRunning) return { label: "Worker process not running", isHealthy: false };
  if (worker.isPaused) return { label: "Paused", isHealthy: false };
  if (worker.lastErrorSafe) return { label: "Running with errors", isHealthy: false };
  return { label: "Running", isHealthy: true };
}

/**
 * Gmail alert intake status: process liveness, schedule, last error and a
 * pause/resume button. Used on both the dashboard and Settings.
 */
export function WorkerStatusPanel({ worker, isBusy, onTogglePause }: {
  worker: WorkerStatus;
  isBusy: boolean;
  onTogglePause: (shouldPause: boolean) => void;
}) {
  const state = describeIntakeState(worker);
  const isPollingActive = worker.isEnabled && !worker.isPaused;
  return (
    <div className="worker-meta">
      <div className="meta-row"><span>Intake</span><strong className={`status-indicator ${state.isHealthy ? "connected" : ""}`}>{state.label}</strong></div>
      <div className="meta-row"><span>Worker heartbeat</span><strong>{formatRelativeTime(worker.lastHeartbeatAt)}</strong></div>
      <div className="meta-row"><span>Last successful poll</span><strong>{formatDateTime(worker.lastSuccessfulPollAt)}</strong></div>
      <div className="meta-row"><span>Next poll</span><strong>{isPollingActive && worker.nextPollAt ? formatDateTime(worker.nextPollAt) : isPollingActive ? "On next worker tick" : "Not scheduled"}</strong></div>
      <div className="meta-row"><span>Every</span><strong>{worker.pollIntervalMinutes} min</strong></div>
      {worker.lastErrorSafe && <div className="notice notice-error">{worker.lastErrorSafe}</div>}
      {worker.isEnabled && !worker.isProcessRunning && (
        <p className="field-help">Start it with <code>npm run worker</code> or the systemd service (docs/LOCAL_RUN.md).</p>
      )}
      {worker.isEnabled && (
        <button className="button button-secondary" type="button" disabled={isBusy} onClick={() => onTogglePause(isPollingActive)}>
          {isPollingActive ? <Pause /> : <Play />}{isPollingActive ? "Pause intake" : "Resume intake"}
        </button>
      )}
    </div>
  );
}
