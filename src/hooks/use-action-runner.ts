"use client";

import { useState } from "react";
import type { ApiResult } from "@/lib/api-client/http";
import type { Feedback } from "@/components/ui/feedback-notice";

/**
 * Runs one button action at a time: tracks which item is busy, shows the
 * result as feedback, and calls `onSuccess` (usually a reload) afterwards.
 */
export function useActionRunner(onSuccess?: () => void | Promise<void>) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function runAction<T>(key: string, action: () => Promise<ApiResult<T>>, successText: string): Promise<ApiResult<T>> {
    setBusyKey(key);
    setFeedback(null);
    const result = await action();
    setBusyKey(null);
    setFeedback(result.ok ? { tone: "success", text: successText } : { tone: "error", text: result.error });
    if (result.ok) await onSuccess?.();
    return result;
  }

  return { busyKey, feedback, setFeedback, runAction };
}
