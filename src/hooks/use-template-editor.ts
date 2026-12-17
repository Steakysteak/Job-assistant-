"use client";

import { useEffect, useState } from "react";
import type { Feedback } from "@/components/ui/feedback-notice";
import { fetchTemplates, saveTemplate } from "@/lib/api-client/settings-api";
import type { EmailTemplate } from "@/types/api";

/** Loads the three templates, tracks the selected tab and saves edits. */
export function useTemplateEditor() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("FRONTEND");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void fetchTemplates().then((result) => {
      if (!isCurrent) return;
      if (result.ok) setTemplates(result.data);
      else setFeedback({ tone: "error", text: result.error });
    });
    return () => { isCurrent = false; };
  }, []);

  const currentTemplate = templates.find((template) => template.category === selectedCategory);

  function updateCurrent<Field extends keyof EmailTemplate>(field: Field, value: EmailTemplate[Field]) {
    setTemplates((current) => current.map((template) => (template.category === selectedCategory ? { ...template, [field]: value } : template)));
  }

  async function saveCurrent() {
    if (!currentTemplate) return;
    setIsSaving(true);
    const result = await saveTemplate(currentTemplate);
    setIsSaving(false);
    if (!result.ok) {
      setFeedback({ tone: "error", text: result.error });
      return;
    }
    setTemplates((current) => current.map((template) => (template.id === result.data.id ? result.data : template)));
    setFeedback(result.data.configured
      ? { tone: "success", text: "Template saved and ready to send." }
      : { tone: "warning", text: `Saved, but still has placeholders: ${result.data.unresolvedPlaceholders.join(", ")}.` });
  }

  return { templates, selectedCategory, setSelectedCategory, currentTemplate, updateCurrent, saveCurrent, isSaving, feedback };
}
