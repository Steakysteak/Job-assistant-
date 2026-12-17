"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle, LoaderCircle, Send } from "lucide-react";
import type { EmailTemplate } from "@/types/api";

/**
 * Final confirmation before Gmail sends. Shows recipient, subject and template,
 * and states that the body goes out exactly as saved. Escape closes it.
 */
export function SendConfirmationDialog({ recipientEmail, template, isSending, similarDuplicateWarning, allowSimilarDuplicate, onAllowSimilarDuplicate, onCancel, onConfirm }: {
  recipientEmail: string;
  template: EmailTemplate;
  isSending: boolean;
  similarDuplicateWarning: string;
  allowSimilarDuplicate: boolean;
  onAllowSimilarDuplicate: (allowed: boolean) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelButton.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape" && !isSending) onCancel(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isSending, onCancel]);

  const needsDuplicateConsent = Boolean(similarDuplicateWarning) && !allowSimilarDuplicate;
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-heading">
        <h2 id="confirm-heading">Send this application?</h2>
        <p>Gmail will send the subject and body exactly as saved in this template. The app does not add or rewrite anything.</p>
        <div className="modal-details">
          <div><strong>To</strong> {recipientEmail}</div>
          <div><strong>Subject</strong> {template.subject}</div>
          <div><strong>Template</strong> {template.name}</div>
        </div>
        {similarDuplicateWarning && (
          <div className="notice notice-warning">
            <AlertTriangle size={14} /> {similarDuplicateWarning}
            <label className="check-row" style={{ marginTop: 9 }}>
              <input type="checkbox" checked={allowSimilarDuplicate} onChange={(event) => onAllowSimilarDuplicate(event.target.checked)} />
              I confirm this is a separate opportunity and want to continue.
            </label>
          </div>
        )}
        <div className="button-row">
          <button ref={cancelButton} className="button button-secondary" type="button" disabled={isSending} onClick={onCancel}>Cancel</button>
          <button className="button button-primary" type="button" disabled={isSending || needsDuplicateConsent} onClick={onConfirm}>
            {isSending ? <LoaderCircle className="spin" /> : <Send />}{isSending ? "Sending" : "Send through Gmail"}
          </button>
        </div>
      </section>
    </div>
  );
}
