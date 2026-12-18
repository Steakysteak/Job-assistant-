"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Feedback } from "@/components/ui/feedback-notice";
import { sendApplication } from "@/lib/api-client/opportunities-api";
import { dashboardAfterSendUrl } from "@/lib/routes";
import type { EmailTemplate } from "@/types/api";

type SendDependencies = {
  opportunityId: string;
  recipientEmail: string | null;
  template: EmailTemplate | undefined;
  /** Persists review edits first so the server checks what the user sees. */
  saveDraft: () => Promise<boolean>;
  /** Reloads the page data after any send outcome. */
  onFinished: () => Promise<void>;
  setFeedback: (feedback: Feedback | null) => void;
};

/**
 * Confirmation dialog state and the send call. The exact subject/body shown in
 * the preview go with the request, so the server refuses if the template changed.
 * A confirmed send returns to the dashboard's empty paste box for the next post.
 */
export function useSendApplication({ opportunityId, recipientEmail, template, saveDraft, onFinished, setFeedback }: SendDependencies) {
  const router = useRouter();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [similarDuplicateWarning, setSimilarDuplicateWarning] = useState("");
  const [allowSimilarDuplicate, setAllowSimilarDuplicate] = useState(false);
  const [existingOpportunityId, setExistingOpportunityId] = useState("");

  function openConfirmation() {
    setSimilarDuplicateWarning("");
    setAllowSimilarDuplicate(false);
    setIsConfirmOpen(true);
  }

  async function confirmSend() {
    if (!template || !recipientEmail) return;
    setIsSending(true);
    setFeedback(null);
    if (!(await saveDraft())) {
      setIsSending(false);
      return;
    }
    const result = await sendApplication(opportunityId, {
      recipientEmail,
      templateId: template.id,
      subjectSnapshot: template.subject,
      bodySnapshot: template.body,
      confirmed: true,
      allowSimilarDuplicate,
    });
    setIsSending(false);

    if (!result.ok && typeof result.body.warning === "string") {
      setSimilarDuplicateWarning(result.body.warning);
      setExistingOpportunityId(String(result.body.existingOpportunityId ?? ""));
      return;
    }
    if (result.ok && result.data.status === "SENT") {
      router.push(dashboardAfterSendUrl(recipientEmail));
      return;
    }
    setIsConfirmOpen(false);
    setExistingOpportunityId(!result.ok && typeof result.body.existingOpportunityId === "string" ? result.body.existingOpportunityId : "");
    setFeedback(describeSendOutcome(result));
    await onFinished();
  }

  return {
    isConfirmOpen, isSending, similarDuplicateWarning, allowSimilarDuplicate, existingOpportunityId,
    openConfirmation, closeConfirmation: () => setIsConfirmOpen(false), setAllowSimilarDuplicate, confirmSend,
  };
}

/** Turns the API result into honest feedback: "sent" only when Gmail confirmed it. */
function describeSendOutcome(result: Awaited<ReturnType<typeof sendApplication>>): Feedback {
  if (result.ok && result.data.status === "SENT") {
    return { tone: "success", text: `Gmail confirmed the send. Message ID: ${result.data.gmailMessageId}` };
  }
  if (result.ok) {
    return { tone: "warning", text: result.data.error ?? "Gmail did not confirm the result. Check Gmail Sent and record the outcome below." };
  }
  return { tone: "error", text: result.error };
}
