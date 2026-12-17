"use client";

import { RefreshCw } from "lucide-react";
import { ActionQueue } from "@/components/dashboard/action-queue";
import { AnalyzePostForm } from "@/components/dashboard/analyze-post-form";
import { SetupChecklistCard } from "@/components/dashboard/setup-checklist-card";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { SystemStatusCard } from "@/components/dashboard/system-status-card";
import { PageHeading } from "@/components/ui/page-heading";
import { useDashboard } from "@/hooks/use-dashboard";

/**
 * Dashboard: setup progress, status counters, the action queue, a paste box
 * and system health. It refreshes itself every 30 seconds.
 */
export default function DashboardPage() {
  const { overview, loadError, isLoading, reload } = useDashboard();

  return (
    <>
      <PageHeading
        eyebrow="Personal application desk"
        title="Dashboard"
        description="Everything waiting on you, and what the app is doing in the background."
        actions={<button className="button button-secondary" type="button" onClick={() => void reload()}><RefreshCw />Refresh</button>}
      />
      {loadError && <div className="notice notice-error" role="alert">{loadError}</div>}
      {isLoading && !overview && <div className="loading">Loading your local records…</div>}
      {overview && (
        <>
          <SetupChecklistCard steps={overview.setupChecklist} />
          <SummaryCards summary={overview.summary} />
          <div className="dashboard-grid">
            <div className="stack">
              <ActionQueue queue={overview.actionQueue} onChanged={reload} />
              <AnalyzePostForm />
            </div>
            <aside className="stack">
              <SystemStatusCard overview={overview} onChanged={reload} />
            </aside>
          </div>
        </>
      )}
    </>
  );
}
