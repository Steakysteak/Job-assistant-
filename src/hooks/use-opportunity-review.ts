"use client";

import { useCallback, useEffect, useState } from "react";
import type { Feedback } from "@/components/ui/feedback-notice";
import { fetchOpportunity, saveReviewCorrections } from "@/lib/api-client/opportunities-api";
import { fetchGmailStatus, fetchResumeStatus, fetchTemplates } from "@/lib/api-client/settings-api";
import { createReviewDraft, listSendBlockers, toCorrectionsPayload } from "@/lib/review/send-readiness";
import type { EmailTemplate, GmailStatus, OpportunityDetail, ResumeStatus, ReviewDraft } from "@/types/api";

/**
 * Loads one opportunity with templates, Gmail and resume status, keeps an editable
 * draft, saves corrections and works out which template and blockers apply.
 */
export function useOpportunityReview(opportunityId: string) {
  const [opportunity, setOpportunity] = useState<OpportunityDetail | null>(null);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [gmail, setGmail] = useState<GmailStatus | null>(null);
  const [resume, setResume] = useState<ResumeStatus | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [loadError, setLoadError] = useState("");

  const reload = useCallback(async () => {
    const [opportunityResult, templateResult, gmailResult, resumeResult] = await Promise.all([
      fetchOpportunity(opportunityId), fetchTemplates(), fetchGmailStatus(), fetchResumeStatus(),
    ]);
    if (opportunityResult.ok) {
      setOpportunity(opportunityResult.data);
      setDraft(createReviewDraft(opportunityResult.data));
    } else {
      setLoadError(opportunityResult.error);
    }
    if (templateResult.ok) setTemplates(templateResult.data);
    if (gmailResult.ok) setGmail(gmailResult.data);
    if (resumeResult.ok) setResume(resumeResult.data);
    setIsLoading(false);
  }, [opportunityId]);

  useEffect(() => {
    const initialLoad = setTimeout(() => void reload(), 0);
    return () => clearTimeout(initialLoad);
  }, [reload]);

  /** Changes one draft field; a new category also resets the template choice. */
  function updateDraft<Field extends keyof ReviewDraft>(field: Field, value: ReviewDraft[Field]) {
    setDraft((current) => (current ? { ...current, [field]: value } : current));
    if (field === "category") setSelectedTemplateId("");
  }

  /** Saves the draft. Returns true on success so sending can depend on it. */
  async function saveDraft(): Promise<boolean> {
    if (!draft) return false;
    setIsSaving(true);
    const result = await saveReviewCorrections(opportunityId, toCorrectionsPayload(draft));
    setIsSaving(false);
    if (!result.ok) {
      setFeedback({ tone: "error", text: result.error });
      return false;
    }
    setOpportunity((current) => (current ? { ...current, ...result.data, sends: current.sends } : current));
    setFeedback({ tone: "success", text: "Review changes saved locally." });
    return true;
  }

  const categoryTemplates = templates.filter((template) => template.category === draft?.category);
  const currentTemplate = categoryTemplates.find((template) => template.id === selectedTemplateId)
    ?? categoryTemplates.find((template) => template.isActive)
    ?? categoryTemplates[0];
  const sendBlockers = opportunity && draft ? listSendBlockers({ opportunity, draft, template: currentTemplate, gmail, resume }) : [];

  return {
    opportunity, draft, gmail, resume, categoryTemplates, currentTemplate, sendBlockers,
    isLoading, isSaving, loadError, feedback, setFeedback,
    updateDraft, saveDraft, selectTemplate: setSelectedTemplateId, reload,
  };
}
