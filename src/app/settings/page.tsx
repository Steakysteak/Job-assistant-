"use client";

import { Activity } from "lucide-react";
import { GmailConnectionCard } from "@/components/settings/gmail-connection-card";
import { LocalDataCard } from "@/components/settings/local-data-card";
import { ResumeAttachmentCard } from "@/components/settings/resume-attachment-card";
import { SendAndIntakeForm } from "@/components/settings/send-and-intake-form";
import { TemplateEditor } from "@/components/settings/template-editor";
import { FeedbackNotice } from "@/components/ui/feedback-notice";
import { PageHeading } from "@/components/ui/page-heading";
import { SurfaceSection } from "@/components/ui/surface-section";
import { WorkerStatusPanel } from "@/components/worker/worker-status-panel";
import { useConnectionStatus } from "@/hooks/use-connection-status";

/** Settings: templates, limits, Gmail intake, resume attachment, Gmail connection, worker and local data. */
export default function SettingsPage() {
  const connection = useConnectionStatus();
  return (
    <>
      <PageHeading eyebrow="Preferences and connections" title="Settings" description="Templates, safety limits, Gmail connection and optional alert intake." />
      <FeedbackNotice feedback={connection.feedback} />
      <div className="settings-grid">
        <div>
          <TemplateEditor />
          <SendAndIntakeForm onSaved={() => void connection.reload()} />
        </div>
        <aside>
          <ResumeAttachmentCard />
          <GmailConnectionCard gmail={connection.gmail} isBusy={connection.isBusy} onConnect={() => void connection.connect()} onDisconnect={() => void connection.disconnect()} />
          <SurfaceSection className="setting-section" title="Worker status" description="Separate process: npm run worker" aside={<Activity size={17} color="#176f50" />}>
            <div className="surface-body">
              {connection.worker
                ? <WorkerStatusPanel worker={connection.worker} isBusy={connection.isBusy} onTogglePause={(shouldPause) => void connection.togglePause(shouldPause)} />
                : <div className="loading">Loading…</div>}
              {connection.worker && !connection.worker.isEnabled && <p className="small-muted">Turn on alert import in the form on the left to let the worker poll.</p>}
            </div>
          </SurfaceSection>
          <LocalDataCard />
        </aside>
      </div>
    </>
  );
}
