import { Search } from "lucide-react";
import { formatEnumLabel, OPPORTUNITY_STATUSES, ROLE_CATEGORIES } from "@/lib/domain/enums";
import type { HistoryFilterValues } from "@/hooks/use-history";

/** Search box plus status, category and date filters for the History page. */
export function HistoryFilters({ filters, onChange, onSearch }: {
  filters: HistoryFilterValues;
  onChange: (field: keyof HistoryFilterValues, value: string) => void;
  onSearch: () => void;
}) {
  return (
    <form className="history-toolbar" onSubmit={(event) => { event.preventDefault(); onSearch(); }}>
      <label className="sr-only" htmlFor="history-search">Search recipient, company or role</label>
      <input id="history-search" className="text-input" placeholder="Recipient, company, or role" value={filters.query} onChange={(event) => onChange("query", event.target.value)} />
      <label className="sr-only" htmlFor="history-status">Filter by status</label>
      <select id="history-status" className="select-input" value={filters.status} onChange={(event) => onChange("status", event.target.value)}>
        <option value="">All statuses</option>
        {OPPORTUNITY_STATUSES.map((status) => <option key={status} value={status}>{formatEnumLabel(status)}</option>)}
      </select>
      <label className="sr-only" htmlFor="history-category">Filter by category</label>
      <select id="history-category" className="select-input" value={filters.category} onChange={(event) => onChange("category", event.target.value)}>
        <option value="">All categories</option>
        {ROLE_CATEGORIES.map((category) => <option key={category} value={category}>{formatEnumLabel(category)}</option>)}
      </select>
      <label className="sr-only" htmlFor="history-from">From date</label>
      <input id="history-from" className="text-input date-input" type="date" value={filters.fromDate} onChange={(event) => onChange("fromDate", event.target.value)} />
      <label className="sr-only" htmlFor="history-to">To date</label>
      <input id="history-to" className="text-input date-input" type="date" value={filters.toDate} onChange={(event) => onChange("toDate", event.target.value)} />
      <button className="button button-primary" type="submit"><Search />Search</button>
    </form>
  );
}
