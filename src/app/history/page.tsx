"use client";

import { Download } from "lucide-react";
import { HistoryFilters } from "@/components/history/history-filters";
import { HistoryTable } from "@/components/history/history-table";
import { PageHeading } from "@/components/ui/page-heading";
import { useHistory } from "@/hooks/use-history";

/** History: search every opportunity and send attempt; export the same view as CSV. */
export default function HistoryPage() {
  const history = useHistory();
  return (
    <>
      <PageHeading
        eyebrow="Local record"
        title="Application history"
        description="Search opportunities and their confirmed, failed or uncertain send attempts."
        actions={<a className="button button-secondary" href={history.csvHref}><Download />Export CSV</a>}
      />
      <section className="surface">
        <HistoryFilters filters={history.filters} onChange={history.updateFilter} onSearch={history.runSearch} />
        {history.error && <div className="notice notice-error">{history.error}</div>}
        {history.isLoading
          ? <div className="loading">Loading history…</div>
          : history.rows.length === 0
            ? <div className="empty-state">No matching records.</div>
            : <HistoryTable rows={history.rows} />}
      </section>
    </>
  );
}
