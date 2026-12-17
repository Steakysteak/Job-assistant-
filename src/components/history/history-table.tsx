import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { describeOpportunity, formatDate, formatDateTime } from "@/lib/format";
import type { HistoryRow } from "@/types/api";

/** History results: one row per opportunity with its latest send attempt. */
export function HistoryTable({ rows }: { rows: HistoryRow[] }) {
  return (
    <div className="recent-table-wrap">
      <table className="recent-table">
        <thead><tr><th>Opportunity</th><th>Recipient</th><th>Category</th><th>Status</th><th>Latest send</th></tr></thead>
        <tbody>{rows.map((row) => <HistoryTableRow key={row.id} row={row} />)}</tbody>
      </table>
    </div>
  );
}

function HistoryTableRow({ row }: { row: HistoryRow }) {
  const { title, subtitle } = describeOpportunity(row);
  const latestSend = row.sends[0];
  return (
    <tr>
      <td>
        <Link href={`/opportunities/${row.id}`}>
          <div className="table-primary">{title}</div>
          <div className="table-secondary">{subtitle} · {formatDate(row.createdAt)}</div>
        </Link>
      </td>
      <td>{row.recipientEmail || "Not selected"}</td>
      <td><StatusBadge value={row.category} /></td>
      <td><StatusBadge value={row.status} /></td>
      <td>
        {latestSend ? (
          <>
            <div>{latestSend.sentAt ? formatDateTime(latestSend.sentAt) : <StatusBadge value={latestSend.status} />}</div>
            <div className="table-secondary">{latestSend.gmailMessageId ? `Gmail ID ${latestSend.gmailMessageId}` : latestSend.errorMessageSafe ?? ""}</div>
          </>
        ) : <span className="small-muted">No send attempt</span>}
      </td>
    </tr>
  );
}
