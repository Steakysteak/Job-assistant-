import { ExternalLink, EyeOff, RotateCcw, Split } from "lucide-react";
import type { OpportunityDetail } from "@/types/api";

/** Secondary actions: open the original link, split by recipient, ignore or restore. */
export function OpportunityActions({ opportunity, busyKey, onIgnore, onRestore, onSplit }: {
  opportunity: OpportunityDetail;
  busyKey: string | null;
  onIgnore: () => void;
  onRestore: () => void;
  onSplit: () => void;
}) {
  const canSplit = opportunity.allExtractedEmails.length > 1 && opportunity.status !== "SENT";
  return (
    <div className="button-row">
      {opportunity.sourceReference && (
        <a className="button button-secondary" href={opportunity.sourceReference} target="_blank" rel="noreferrer noopener"><ExternalLink />Open original link</a>
      )}
      {canSplit && <button className="button button-secondary" type="button" disabled={busyKey === "split"} onClick={onSplit}><Split />Split into one per email</button>}
      {opportunity.status === "IGNORED"
        ? <button className="button button-secondary" type="button" disabled={busyKey === "restore"} onClick={onRestore}><RotateCcw />Restore</button>
        : opportunity.status !== "SENT" && <button className="button button-quiet" type="button" disabled={busyKey === "ignore"} onClick={onIgnore}><EyeOff />Ignore</button>}
    </div>
  );
}
