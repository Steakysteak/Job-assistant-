"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { analyzePostText } from "@/lib/api-client/opportunities-api";

/** Minimum characters before the Analyze button enables (matches the API rule). */
export const MIN_POST_LENGTH = 20;

/** State and submit handler for the "paste a post" form. Opens the review page on success. */
export function useAnalyzePost() {
  const router = useRouter();
  const [rawText, setRawText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");

  async function analyze() {
    setIsAnalyzing(true);
    setError("");
    const result = await analyzePostText(rawText);
    setIsAnalyzing(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const duplicateFlag = result.data.isDuplicate ? "?duplicate=1" : "";
    router.push(`/opportunities/${result.data.opportunityId}${duplicateFlag}`);
  }

  return { rawText, setRawText, isAnalyzing, error, canAnalyze: rawText.trim().length >= MIN_POST_LENGTH && !isAnalyzing, analyze };
}
