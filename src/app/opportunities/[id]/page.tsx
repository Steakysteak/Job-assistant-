"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EmailPreviewPanel } from "@/components/review/email-preview-panel";
import { OpportunityActions } from "@/components/review/opportunity-actions";
import { OriginalPostPanel } from "@/components/review/original-post-panel";
import { ReviewDetailsForm } from "@/components/review/review-details-form";
import { SendAttemptsList } from "@/components/review/send-attempts-list";
import { SendConfirmationDialog } from "@/components/review/send-confirmation-dialog";
import { FeedbackNotice } from "@/components/ui/feedback-notice";
import { PageHeading } from "@/components/ui/page-heading";
import { useActionRunner } from "@/hooks/use-action-runner";
import { useOpportunityReview } from "@/hooks/use-opportunity-review";
import { useSendApplication } from "@/hooks/use-send-application";
import { ignoreOpportunity, resolveUncertainSend, restoreOpportunity, splitOpportunity } from "@/lib/api-client/opportunities-api";
import { formatDate } from "@/lib/format";

/** Review page: correct fields, preview the exact email, then confirm and send. */
export default function OpportunityReviewPage() {
  const { id } = useParams<{ id: string }>();
  const isDuplicatePaste = useSearchParams().get("duplicate") === "1";
  const review = useOpportunityReview(id);
  const actions = useActionRunner(review.reload);
  const sending = useSendApplication({
    opportunityId: id,
    recipientEmail: review.draft?.recipientEmail ?? null,
    template: review.currentTemplate,
    saveDraft: review.saveDraft,
    onFinished: review.reload,
    setFeedback: review.setFeedback,
  });

  if (review.isLoading) return <div className="loading">Loading opportunity…</div>;
  const { opportunity, draft } = review;
  if (!opportunity || !draft) {
    return <div><p className="error-text">{review.loadError || "Opportunity not found."}</p><Link className="button button-secondary" href="/">Back to dashboard</Link></div>;
  }

  return (
    <>
      <PageHeading
        eyebrow="Opportunity review"
        title={opportunity.jobTitle || "Untitled opportunity"}
        description={`${opportunity.company || "Company not identified"} · Added ${formatDate(opportunity.createdAt)}`}
        actions={<Link className="button button-secondary" href="/"><ArrowLeft />Dashboard</Link>}
      />
      {isDuplicatePaste && <div className="notice notice-warning">This post was already analyzed earlier, so its existing record is open below.</div>}
      <OpportunityActions
        opportunity={opportunity}
        busyKey={actions.busyKey}
        onIgnore={() => void actions.runAction("ignore", () => ignoreOpportunity(id), "Ignored. Restore it any time from this page or History.")}
        onRestore={() => void actions.runAction("restore", () => restoreOpportunity(id), "Restored to review.")}
        onSplit={() => void actions.runAction("split", () => splitOpportunity(id), "Split into one opportunity per email. Each copy now appears on the dashboard.")}
      />
      <FeedbackNotice feedback={actions.feedback} />

      <div className="review-layout">
        <div className="stack">
          <ReviewDetailsForm opportunity={opportunity} draft={draft} isSaving={review.isSaving} onChange={review.updateDraft} onSave={() => void review.saveDraft()} />
          <OriginalPostPanel rawText={opportunity.rawText} />
        </div>
        <div className="stack">
          <EmailPreviewPanel
            templates={review.categoryTemplates}
            currentTemplate={review.currentTemplate}
            recipientEmail={draft.recipientEmail}
            resume={review.resume}
            sendBlockers={review.sendBlockers}
            onSelectTemplate={review.selectTemplate}
            onSend={sending.openConfirmation}
          >
            <FeedbackNotice feedback={review.feedback} />
            {sending.existingOpportunityId && <Link className="button button-secondary" href={`/opportunities/${sending.existingOpportunityId}`}>View existing application</Link>}
          </EmailPreviewPanel>
          <SendAttemptsList
            sends={opportunity.sends}
            busySendId={actions.busyKey}
            onResolve={(sendId, outcome) => void actions.runAction(sendId, () => resolveUncertainSend(sendId, outcome), "Outcome recorded.")}
          />
        </div>
      </div>

      {sending.isConfirmOpen && review.currentTemplate && draft.recipientEmail && (
        <SendConfirmationDialog
          recipientEmail={draft.recipientEmail}
          template={review.currentTemplate}
          resume={review.resume}
          isSending={sending.isSending}
          similarDuplicateWarning={sending.similarDuplicateWarning}
          allowSimilarDuplicate={sending.allowSimilarDuplicate}
          onAllowSimilarDuplicate={sending.setAllowSimilarDuplicate}
          onCancel={sending.closeConfirmation}
          onConfirm={() => void sending.confirmSend()}
        />
      )}
    </>
  );
}
