"use client";

import { useCallback, useEffect, useState } from "react";
import type { Feedback } from "@/components/ui/feedback-notice";
import { disconnectGmail, fetchGmailStatus, fetchWorkerStatus, setWorkerPaused, startGmailConnection } from "@/lib/api-client/settings-api";
import type { GmailStatus, WorkerStatus } from "@/types/api";

/** Messages for the `?gmail=` value the OAuth callback appends to the Settings URL. */
const OAUTH_OUTCOME_FEEDBACK: Record<string, Feedback> = {
  connected: { tone: "success", text: "Gmail is connected." },
  denied: { tone: "warning", text: "Google consent was cancelled. Nothing was changed." },
  "state-error": { tone: "error", text: "The OAuth session expired or did not match. Click Connect Gmail again." },
  reconnect: { tone: "error", text: "Google did not return a refresh token. Remove the app's access in your Google Account, then connect again." },
  failed: { tone: "error", text: "Gmail connection failed. Check the client ID, secret and redirect URI in .env." },
};

/** Gmail connection and worker status for Settings, with connect/disconnect and pause/resume actions. */
export function useConnectionStatus() {
  const [gmail, setGmail] = useState<GmailStatus | null>(null);
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const reload = useCallback(async () => {
    const [gmailResult, workerResult] = await Promise.all([fetchGmailStatus(), fetchWorkerStatus()]);
    if (gmailResult.ok) setGmail(gmailResult.data);
    if (workerResult.ok) setWorker(workerResult.data);
  }, []);

  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("gmail");
    const initialLoad = setTimeout(() => {
      if (outcome && OAUTH_OUTCOME_FEEDBACK[outcome]) setFeedback(OAUTH_OUTCOME_FEEDBACK[outcome]);
      void reload();
    }, 0);
    return () => clearTimeout(initialLoad);
  }, [reload]);

  async function connect() {
    setIsBusy(true);
    const result = await startGmailConnection();
    if (result.ok) {
      window.location.assign(result.data.authorizationUrl);
      return;
    }
    setIsBusy(false);
    setFeedback({ tone: "error", text: result.error });
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Gmail? The app will revoke its access and delete the local token.")) return;
    setIsBusy(true);
    const result = await disconnectGmail();
    setIsBusy(false);
    setFeedback(result.ok ? { tone: "success", text: "Gmail disconnected and local token removed." } : { tone: "error", text: result.error });
    await reload();
  }

  async function togglePause(shouldPause: boolean) {
    setIsBusy(true);
    const result = await setWorkerPaused(shouldPause);
    setIsBusy(false);
    if (!result.ok) setFeedback({ tone: "error", text: result.error });
    await reload();
  }

  return { gmail, worker, isBusy, feedback, connect, disconnect, togglePause, reload };
}
