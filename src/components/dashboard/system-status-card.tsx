"use client";

import Link from "next/link";
import { Activity, Mail } from "lucide-react";
import { FeedbackNotice } from "@/components/ui/feedback-notice";
import { SurfaceSection } from "@/components/ui/surface-section";
import { WorkerStatusPanel } from "@/components/worker/worker-status-panel";
import { useActionRunner } from "@/hooks/use-action-runner";
import { setWorkerPaused } from "@/lib/api-client/settings-api";
import { formatDateTime } from "@/lib/format";
import { hasDailySendCap } from "@/lib/sending/send-limits";
import type { DashboardOverview } from "@/types/api";

/** Today's sends against the daily cap, as a bar; just a count when there is no cap. */
function SendBudgetMeter({ budget }: { budget: DashboardOverview["sendBudget"] }) {
  if (!hasDailySendCap(budget)) {
    return (
      <div className="budget">
        <div className="meta-row"><span>Sent today</span><strong>{budget.sentToday} (no daily limit)</strong></div>
        <p className="field-help">Last send {formatDateTime(budget.lastSentAt, "never")}</p>
      </div>
    );
  }
  const usedPercent = Math.min(100, Math.round((budget.sentToday / Math.max(1, budget.dailySendCap)) * 100));
  const remaining = Math.max(0, budget.dailySendCap - budget.sentToday);
  return (
    <div className="budget">
      <div className="meta-row"><span>Sent today</span><strong>{budget.sentToday} / {budget.dailySendCap}</strong></div>
      <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={budget.dailySendCap} aria-valuenow={budget.sentToday} aria-label="Daily send cap used">
        <div className={`meter-fill${remaining === 0 ? " full" : ""}`} style={{ width: `${usedPercent}%` }} />
      </div>
      <p className="field-help">{remaining} send(s) left today · last send {formatDateTime(budget.lastSentAt, "never")}</p>
    </div>
  );
}

/** Gmail connection, send budget and background intake, with pause/resume. */
export function SystemStatusCard({ overview, onChanged }: { overview: DashboardOverview; onChanged: () => Promise<void> }) {
  const { busyKey, feedback, runAction } = useActionRunner(onChanged);
  const { gmail, worker, sendBudget, summary } = overview;
  const togglePause = (shouldPause: boolean) =>
    void runAction("worker", () => setWorkerPaused(shouldPause), shouldPause ? "Intake paused." : "Intake resumed.");

  return (
    <>
      <SurfaceSection className="side-card" title="Sending" description="Gmail connection and daily safety cap" aside={<Mail size={17} color="#176f50" />}>
        <div className="surface-body worker-meta">
          <div className="meta-row">
            <span>Gmail</span>
            <strong className={`status-indicator ${gmail.connected ? "connected" : ""}`}>{gmail.connected ? "Connected" : "Not connected"}</strong>
          </div>
          {!gmail.connected && <Link className="button button-secondary" href="/settings#gmail">Connect Gmail</Link>}
          <SendBudgetMeter budget={sendBudget} />
        </div>
      </SurfaceSection>

      <SurfaceSection
        className="side-card"
        title="Gmail alert intake"
        description={summary.newGmailLeads ? `${summary.newGmailLeads} imported lead(s) waiting for review` : "Read-only import of job-alert emails"}
        aside={<Activity size={17} color="#176f50" />}
      >
        <div className="surface-body">
          <WorkerStatusPanel worker={worker} isBusy={busyKey === "worker"} onTogglePause={togglePause} />
          {!worker.isEnabled && <Link className="button button-secondary" href="/settings#intake">Set up intake</Link>}
          <FeedbackNotice feedback={feedback} />
        </div>
      </SurfaceSection>
    </>
  );
}
