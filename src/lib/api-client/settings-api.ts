import type { AppSettings, DashboardOverview, EmailTemplate, GmailStatus, HistoryRow, ResumeStatus, WorkerStatus } from "@/types/api";
import { requestJson, sendJson } from "./http";

/** Browser-side calls for the dashboard, settings, Gmail connection, worker and history. */

export function fetchDashboard() {
  return requestJson<DashboardOverview>("/api/dashboard");
}

export function fetchTemplates() {
  return requestJson<EmailTemplate[]>("/api/templates");
}

export function saveTemplate(template: Pick<EmailTemplate, "id" | "name" | "subject" | "body" | "isActive">) {
  const { id, ...fields } = template;
  return sendJson<EmailTemplate>(`/api/templates/${id}`, "PUT", fields);
}

export function fetchSettings() {
  return requestJson<AppSettings>("/api/settings");
}

export function saveSettings(settings: AppSettings) {
  return sendJson<{ saved: boolean }>("/api/settings", "PUT", settings);
}

export function fetchGmailStatus() {
  return requestJson<GmailStatus>("/api/gmail/status");
}

export function fetchResumeStatus() {
  return requestJson<ResumeStatus>("/api/resume/status");
}

export function startGmailConnection() {
  return sendJson<{ authorizationUrl: string }>("/api/gmail/connect", "POST");
}

export function disconnectGmail() {
  return sendJson<{ connected: boolean }>("/api/gmail/disconnect", "POST");
}

export function fetchWorkerStatus() {
  return requestJson<WorkerStatus>("/api/worker/status");
}

/** Pauses when `shouldPause`, otherwise resumes Gmail alert polling. */
export function setWorkerPaused(shouldPause: boolean) {
  return sendJson<{ isPaused: boolean }>(shouldPause ? "/api/worker/pause" : "/api/worker/resume", "POST");
}

export function fetchHistory(query: URLSearchParams) {
  return requestJson<HistoryRow[]>(`/api/history?${query}`);
}
