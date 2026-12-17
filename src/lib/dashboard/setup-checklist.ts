import type { GmailConnectionStatus } from "../gmail/connection";

/** One onboarding step shown on the dashboard until it is done. */
export type SetupStep = {
  key: string;
  label: string;
  detail: string;
  isDone: boolean;
  /** Page where the user completes the step. */
  actionHref: string;
  actionLabel: string;
  /** Optional steps never block sending. */
  isOptional: boolean;
};

type ChecklistInput = {
  gmail: GmailConnectionStatus;
  worker: { isEnabled: boolean; isProcessRunning: boolean };
  templates: { name: string; configured: boolean; isActive: boolean }[];
};

/**
 * Ordered setup steps: required ones (credentials, Gmail, templates) first,
 * then the optional background intake. Pure, so it is easy to test.
 */
export function buildSetupChecklist({ gmail, worker, templates }: ChecklistInput): SetupStep[] {
  const unconfigured = templates.filter((template) => !template.configured).map((template) => template.name);
  return [
    {
      key: "oauth-env",
      label: "Add Google OAuth credentials",
      detail: gmail.isOAuthConfigured
        ? "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI are set."
        : "Fill the Google values in .env (see docs/GMAIL_SETUP.md), then restart the app.",
      isDone: gmail.isOAuthConfigured,
      actionHref: "/settings#gmail",
      actionLabel: "Open setup",
      isOptional: false,
    },
    {
      key: "gmail-connected",
      label: "Connect Gmail",
      detail: gmail.connected ? "Gmail send permission granted." : "Authorize sending from your Gmail account.",
      isDone: gmail.connected && gmail.hasSendScope,
      actionHref: "/settings#gmail",
      actionLabel: "Connect",
      isOptional: false,
    },
    {
      key: "templates",
      label: "Finish your three email templates",
      detail: unconfigured.length ? `Still has placeholders: ${unconfigured.join(", ")}.` : "All templates are ready to send.",
      isDone: unconfigured.length === 0,
      actionHref: "/settings#templates",
      actionLabel: "Edit templates",
      isOptional: false,
    },
    {
      key: "worker",
      label: "Background Gmail alert intake (optional)",
      detail: describeWorkerStep(gmail, worker),
      isDone: worker.isEnabled && gmail.hasReadScope && worker.isProcessRunning,
      actionHref: "/settings#intake",
      actionLabel: "Configure",
      isOptional: true,
    },
  ];
}

function describeWorkerStep(gmail: GmailConnectionStatus, worker: ChecklistInput["worker"]): string {
  if (!worker.isEnabled) return "Turn on ingestion in Settings to import job-alert emails automatically.";
  if (!gmail.hasReadScope) return "Reconnect Gmail so it includes read-only access.";
  if (!worker.isProcessRunning) return "Start the worker with `npm run worker` (or the systemd service).";
  return "Worker is running and polling your alert label.";
}
