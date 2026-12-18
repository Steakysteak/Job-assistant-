"use client";

import Link from "next/link";
import { ListTodo } from "lucide-react";
import { FeedbackNotice } from "@/components/ui/feedback-notice";
import { SurfaceSection } from "@/components/ui/surface-section";
import { useActionRunner } from "@/hooks/use-action-runner";
import { ignoreOpportunity, resolveUncertainSend } from "@/lib/api-client/opportunities-api";
import type { ActionQueue as ActionQueueData, OpportunityListItem } from "@/types/api";
import { describeRecipientState, OpportunityQueueRow } from "./opportunity-queue-row";
import { QueueGroup } from "./queue-group";
import { UncertainSendRow } from "./uncertain-send-row";

/** Opportunity groups in priority order, with the button text each one needs. */
const OPPORTUNITY_GROUPS = [
  { key: "readyToSend", title: "Ready to send", hint: "Reviewed and complete. Open, check the preview and send.", actionLabel: "Review & send" },
  { key: "needsCategory", title: "Choose a category", hint: "The classifier was unsure. Pick Frontend, Full Stack, Backend or GenAI.", actionLabel: "Choose" },
  { key: "pendingReview", title: "Review details", hint: "Confirm the recipient and extracted fields.", actionLabel: "Review" },
  { key: "failed", title: "Failed sends", hint: "Gmail refused these. Fix the cause shown on the page and retry.", actionLabel: "Retry" },
] as const;

/**
 * Everything waiting for the user, grouped by the action it needs, with
 * one-click actions inline. Uncertain sends come first because they block re-sending.
 */
export function ActionQueue({ queue, onChanged }: { queue: ActionQueueData; onChanged: () => Promise<void> }) {
  const { busyKey, feedback, runAction } = useActionRunner(onChanged);
  const totalItems = queue.uncertainSends.length + OPPORTUNITY_GROUPS.reduce((total, group) => total + queue[group.key].length, 0);

  const ignore = (id: string) => void runAction(id, () => ignoreOpportunity(id), "Opportunity ignored. You can restore it from History.");
  const resolve = (sendId: string, outcome: "SENT" | "NOT_SENT") =>
    void runAction(sendId, () => resolveUncertainSend(sendId, outcome), outcome === "SENT" ? "Recorded as sent." : "Recorded as not sent. You can send it again.");

  return (
    <SurfaceSection
      id="action-queue"
      title="Needs your action"
      description={totalItems ? "Work top to bottom. Each item opens its review page." : "Nothing is waiting on you."}
      aside={<ListTodo size={18} color="#176f50" />}
    >
      <div className="surface-body">
        <FeedbackNotice feedback={feedback} />
        {totalItems === 0 && <div className="empty-state">All caught up. Paste a new post above, or let the worker import alerts.</div>}
        <QueueGroup title="Confirm uncertain sends" hint="Gmail did not confirm these. Check Gmail Sent, then record what happened." count={queue.uncertainSends.length}>
          {queue.uncertainSends.map((send) => <UncertainSendRow key={send.id} send={send} isBusy={busyKey === send.id} onResolve={resolve} />)}
        </QueueGroup>
        {OPPORTUNITY_GROUPS.map((group) => (
          <QueueGroup key={group.key} title={group.title} hint={group.hint} count={queue[group.key].length}>
            {queue[group.key].map((item: OpportunityListItem) => (
              <OpportunityQueueRow
                key={item.id}
                item={item}
                actionLabel={group.actionLabel}
                note={describeRecipientState(item)}
                isBusy={busyKey === item.id}
                onIgnore={ignore}
              />
            ))}
          </QueueGroup>
        ))}
        {totalItems > 0 && <div className="button-row"><Link className="button button-quiet" href="/history">See everything in History →</Link></div>}
      </div>
    </SurfaceSection>
  );
}
