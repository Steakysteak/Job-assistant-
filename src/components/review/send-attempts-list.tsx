import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateTime } from "@/lib/format";
import type { SendAttempt } from "@/types/api";

/** Every stored send attempt. Uncertain ones offer the "was it sent?" resolution. */
export function SendAttemptsList({ sends, busySendId, onResolve }: {
  sends: SendAttempt[];
  busySendId: string | null;
  onResolve: (sendId: string, outcome: "SENT" | "NOT_SENT") => void;
}) {
  if (sends.length === 0) return null;
  return (
    <section className="surface">
      <div className="surface-heading"><div><h2>Send attempts</h2><p>Each attempt is stored locally with its exact content.</p></div></div>
      <ul className="surface-body attempt-list">
        {sends.map((send) => (
          <li key={send.id} className="attempt">
            <div className="meta-row">
              <span><StatusBadge value={send.status} /> to {send.recipientEmail}</span>
              <strong>{formatDateTime(send.sentAt ?? send.createdAt)}</strong>
            </div>
            {send.gmailMessageId && <div className="field-help">Gmail message ID: {send.gmailMessageId}</div>}
            {send.errorMessageSafe && <div className="field-help">{send.errorMessageSafe}</div>}
            {(send.status === "UNKNOWN" || send.status === "PENDING") && (
              <div className="button-row">
                <a className="button button-quiet button-small" href="https://mail.google.com/mail/u/0/#sent" target="_blank" rel="noreferrer">Open Gmail Sent</a>
                <button className="button button-secondary button-small" type="button" disabled={busySendId === send.id} onClick={() => onResolve(send.id, "SENT")}>It was sent</button>
                <button className="button button-secondary button-small" type="button" disabled={busySendId === send.id} onClick={() => onResolve(send.id, "NOT_SENT")}>It was not sent</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
