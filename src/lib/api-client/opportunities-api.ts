import type { OpportunityDetail, SendResponse } from "@/types/api";
import { requestJson, sendJson } from "./http";

/** Browser-side calls for analyzing, reviewing and sending opportunities. */

export function analyzePostText(rawText: string) {
  return sendJson<{ opportunityId: string; isDuplicate: boolean }>("/api/opportunities/analyze", "POST", { rawText });
}

export function fetchOpportunity(id: string) {
  return requestJson<OpportunityDetail>(`/api/opportunities/${id}`);
}

export function saveReviewCorrections(id: string, corrections: Record<string, unknown>) {
  return sendJson<OpportunityDetail>(`/api/opportunities/${id}`, "PATCH", corrections);
}

export function ignoreOpportunity(id: string) {
  return sendJson<{ status: string }>(`/api/opportunities/${id}/ignore`, "POST");
}

export function restoreOpportunity(id: string) {
  return sendJson<{ status: string }>(`/api/opportunities/${id}/ignore`, "DELETE");
}

export function splitOpportunity(id: string) {
  return sendJson<{ opportunityIds: string[] }>(`/api/opportunities/${id}/split`, "POST");
}

export type SendApplicationPayload = {
  recipientEmail: string;
  templateId: string;
  subjectSnapshot: string;
  bodySnapshot: string;
  confirmed: true;
  allowSimilarDuplicate: boolean;
};

export function sendApplication(id: string, payload: SendApplicationPayload) {
  return sendJson<SendResponse>(`/api/opportunities/${id}/send`, "POST", payload);
}

/** Records what the user found in Gmail Sent for an uncertain attempt. */
export function resolveUncertainSend(sendId: string, outcome: "SENT" | "NOT_SENT") {
  return sendJson<{ resolved: boolean }>(`/api/sends/${sendId}/resolve`, "POST", { outcome });
}
