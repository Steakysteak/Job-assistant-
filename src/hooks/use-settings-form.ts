"use client";

import { useEffect, useState } from "react";
import type { Feedback } from "@/components/ui/feedback-notice";
import { fetchSettings, saveSettings } from "@/lib/api-client/settings-api";
import type { AppSettings } from "@/types/api";

/** Loads and saves send limits and Gmail intake settings. `onSaved` lets other panels refresh. */
export function useSettingsForm(onSaved?: () => void) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void fetchSettings().then((result) => {
      if (!isCurrent) return;
      if (result.ok) setSettings(result.data);
      else setFeedback({ tone: "error", text: result.error });
    });
    return () => { isCurrent = false; };
  }, []);

  function updateSetting<Field extends keyof AppSettings>(field: Field, value: AppSettings[Field]) {
    setSettings((current) => (current ? { ...current, [field]: value } : current));
  }

  async function save() {
    if (!settings) return;
    setIsSaving(true);
    const result = await saveSettings(settings);
    setIsSaving(false);
    setFeedback(result.ok ? { tone: "success", text: "Settings saved locally." } : { tone: "error", text: result.error });
    if (result.ok) onSaved?.();
  }

  return { settings, updateSetting, save, isSaving, feedback };
}
