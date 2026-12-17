import Link from "next/link";
import { CheckCheck, X } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateTime } from "@/lib/format";
import type { UncertainSend } from "@/types/api";

/**
 * A send Gmail never confirmed. The user checks Gmail Sent and records the
 * truth here. Until then the opportunity cannot be re-sent, so no duplicates go out.
 */
export function UncertainSendRow({ send, isBusy, onResolve }: {
  send: UncertainSend;
  isBusy: boolean;
  onResolve: (sendId: string, outcome: "SENT" | "NOT_SENT") => void;
}) {
  return (
    <li className="queue-row">
      <div className="queue-main">
        <Link className="table-primary" href={`/opportunities/${send.opportunity.id}`}>
          {send.opportunity.jobTitle || "Untitled role"}
        </Link>
        <div className="table-secondary">To {send.recipientEmail} · “{send.subjectSnapshot}” · {formatDateTime(send.createdAt)}</div>
      </div>
      <div className="queue-tags"><StatusBadge value={send.status} /></div>
      <div className="queue-actions">
        <a className="button button-quiet button-small" href="https://mail.google.com/mail/u/0/#sent" target="_blank" rel="noreferrer">Check Gmail Sent</a>
        <button className="button button-secondary button-small" type="button" disabled={isBusy} onClick={() => onResolve(send.id, "SENT")}><CheckCheck />It was sent</button>
        <button className="button button-secondary button-small" type="button" disabled={isBusy} onClick={() => onResolve(send.id, "NOT_SENT")}><X />Not sent</button>
      </div>
    </li>
  );
}
