"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchDashboard } from "@/lib/api-client/settings-api";
import type { DashboardOverview } from "@/types/api";

/** The dashboard refreshes itself so worker imports and poll times stay current. */
const AUTO_REFRESH_MS = 30_000;

/** Loads the dashboard overview, refreshes it periodically and exposes a manual reload. */
export function useDashboard() {
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loadError, setLoadError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const reload = useCallback(async () => {
    const result = await fetchDashboard();
    if (result.ok) {
      setOverview(result.data);
      setLoadError("");
    } else {
      setLoadError(result.error);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const initialLoad = setTimeout(() => void reload(), 0);
    const timer = setInterval(() => void reload(), AUTO_REFRESH_MS);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(timer);
    };
  }, [reload]);

  return { overview, loadError, isLoading, reload };
}
