import Link from "next/link";
import { EyeOff } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { describeOpportunity, formatDate } from "@/lib/format";
import type { OpportunityListItem } from "@/types/api";

/** One opportunity in the action queue, with its primary action and an Ignore shortcut. */
export function OpportunityQueueRow({ item, actionLabel, note, isBusy, onIgnore }: {
  item: OpportunityListItem;
  actionLabel: string;
  note?: string;
  isBusy: boolean;
  onIgnore: (id: string) => void;
}) {
  const { title, subtitle } = describeOpportunity(item);
  return (
    <li className="queue-row">
      <div className="queue-main">
        <Link className="table-primary" href={`/opportunities/${item.id}`}>{title}</Link>
        <div className="table-secondary">
          {subtitle} · {formatDate(item.createdAt)}{note ? ` · ${note}` : ""}
        </div>
      </div>
      <div className="queue-tags">
        {item.source === "GMAIL_ALERT" && <StatusBadge value="GMAIL_ALERT" />}
        <StatusBadge value={item.category} />
      </div>
      <div className="queue-actions">
        <Link className="button button-primary button-small" href={`/opportunities/${item.id}`}>{actionLabel}</Link>
        <button className="button button-quiet button-small" type="button" disabled={isBusy} onClick={() => onIgnore(item.id)} aria-label={`Ignore ${title}`}>
          <EyeOff />Ignore
        </button>
      </div>
    </li>
  );
}

/** Short hint about the recipient situation, so the user knows what to fix before opening. */
export function describeRecipientState(item: OpportunityListItem): string | undefined {
  if (item.extractedEmailCount === 0) return "no email in post";
  if (!item.recipientEmail && (item.extractedEmailCount ?? 0) > 1) return `${item.extractedEmailCount} emails, choose one`;
  return item.recipientEmail ?? undefined;
}
