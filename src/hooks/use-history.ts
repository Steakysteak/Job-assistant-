"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchHistory } from "@/lib/api-client/settings-api";
import type { HistoryRow } from "@/types/api";

/** Filter values as typed in the History toolbar. Dates are local `YYYY-MM-DD`. */
export type HistoryFilterValues = { query: string; status: string; category: string; fromDate: string; toDate: string };

const EMPTY_FILTERS: HistoryFilterValues = { query: "", status: "", category: "", fromDate: "", toDate: "" };

/** Converts toolbar values to API query params; local dates become whole-day UTC ranges. */
export function buildHistoryQuery(filters: HistoryFilterValues): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.fromDate) params.set("from", new Date(`${filters.fromDate}T00:00:00`).toISOString());
  if (filters.toDate) params.set("to", new Date(`${filters.toDate}T23:59:59.999`).toISOString());
  return params;
}

/** Reads `?status=` / `?category=` from the page URL so dashboard links open pre-filtered. */
function readInitialFilters(): HistoryFilterValues {
  if (typeof window === "undefined") return EMPTY_FILTERS;
  const params = new URLSearchParams(window.location.search);
  return { ...EMPTY_FILTERS, status: params.get("status") ?? "", category: params.get("category") ?? "" };
}

/** History filters, results and a CSV link that matches the current filters. */
export function useHistory() {
  const [filters, setFilters] = useState<HistoryFilterValues>(EMPTY_FILTERS);
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const search = useCallback(async (values: HistoryFilterValues) => {
    setIsLoading(true);
    const result = await fetchHistory(buildHistoryQuery(values));
    if (result.ok) {
      setRows(result.data);
      setError("");
    } else {
      setError(result.error);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    const initialFilters = readInitialFilters();
    const initialLoad = setTimeout(() => {
      setFilters(initialFilters);
      void search(initialFilters);
    }, 0);
    return () => clearTimeout(initialLoad);
  }, [search]);

  const csvParams = buildHistoryQuery(filters);
  csvParams.set("format", "csv");

  return {
    filters,
    updateFilter: (field: keyof HistoryFilterValues, value: string) => setFilters((current) => ({ ...current, [field]: value })),
    rows, isLoading, error,
    runSearch: () => void search(filters),
    csvHref: `/api/history?${csvParams}`,
  };
}
