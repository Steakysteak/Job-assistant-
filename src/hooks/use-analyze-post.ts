"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ClipboardEvent } from "react";
import { analyzePostText } from "@/lib/api-client/opportunities-api";
import { SENT_RECIPIENT_PARAM } from "@/lib/routes";

/** Minimum characters before the Analyze button enables (matches the API rule). */
export const MIN_POST_LENGTH = 20;

/**
 * State and handlers for the "paste a post" form. Pasting into the empty box
 * analyzes at once and opens the review page. Next.js keeps this page's state
 * alive while hidden (cacheComponents), so the box is cleared as soon as a
 * post is analyzed: coming back always shows an empty box.
 */
export function useAnalyzePost() {
  const router = useRouter();
  const [rawText, setRawText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const { sentTo, clearSentNotice } = useSentRecipientNotice();

  async function analyze(text = rawText) {
    setIsAnalyzing(true);
    setError("");
    clearSentNotice();
    const result = await analyzePostText(text);
    setIsAnalyzing(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setRawText("");
    const duplicateFlag = result.data.isDuplicate ? "?duplicate=1" : "";
    router.push(`/opportunities/${result.data.opportunityId}${duplicateFlag}`);
  }

  /** A full post pasted into the empty box is analyzed immediately: no extra click. */
  function analyzeOnPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = event.clipboardData.getData("text");
    if (rawText.trim() || isAnalyzing || pasted.trim().length < MIN_POST_LENGTH) return;
    event.preventDefault();
    setRawText(pasted);
    void analyze(pasted);
  }

  const canAnalyze = rawText.trim().length >= MIN_POST_LENGTH && !isAnalyzing;
  return { rawText, setRawText, isAnalyzing, error, sentTo, canAnalyze, analyze, analyzeOnPaste };
}

/** Reads `?sent=` each time the dashboard is shown after a send, then cleans the URL so a reload does not repeat it. */
function useSentRecipientNotice() {
  const [sentTo, setSentTo] = useState("");
  useEffect(() => {
    const recipient = new URLSearchParams(window.location.search).get(SENT_RECIPIENT_PARAM);
    if (!recipient) return;
    window.history.replaceState(null, "", "/#analyze");
    const showNotice = setTimeout(() => setSentTo(recipient), 0);
    return () => clearTimeout(showNotice);
  }, []);
  return { sentTo, clearSentNotice: () => setSentTo("") };
}
