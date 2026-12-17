import type { HistoryRecord } from "./history";

const CSV_HEADER = ["Created (UTC)", "Recipient", "Company", "Role", "Category", "Opportunity status", "Send status", "Sent at (UTC)", "Gmail message ID"];

/** Cells that start with these could run as formulas when the CSV is opened in a spreadsheet. */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** CSV export of history rows, one line per opportunity with its latest send attempt. */
export function buildHistoryCsv(records: HistoryRecord[]): string {
  const rows = records.map((record) => {
    const latestSend = record.sends[0];
    return [
      record.createdAt.toISOString(),
      record.recipientEmail ?? "",
      record.company,
      record.jobTitle,
      record.category,
      record.status,
      latestSend?.status ?? "",
      latestSend?.sentAt?.toISOString() ?? "",
      latestSend?.gmailMessageId ?? "",
    ];
  });
  return [CSV_HEADER, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
}

/** Quotes a cell and neutralises spreadsheet formula injection from untrusted post text. */
function escapeCsvCell(value: string): string {
  const safeValue = FORMULA_PREFIX.test(value) ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}
