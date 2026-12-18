"use client";

import { useEffect, useState } from "react";
import { fetchResumeStatus } from "@/lib/api-client/settings-api";
import type { ResumeStatus } from "@/types/api";

/** Loads the resume attachment status once; null until it arrives or if the request fails. */
export function useResumeStatus(): ResumeStatus | null {
  const [resume, setResume] = useState<ResumeStatus | null>(null);
  useEffect(() => {
    let isMounted = true;
    void fetchResumeStatus().then((result) => { if (isMounted && result.ok) setResume(result.data); });
    return () => { isMounted = false; };
  }, []);
  return resume;
}
