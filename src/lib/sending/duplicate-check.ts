import { normalizeDuplicateField } from "../security/normalize-key";

/** A previous send attempt that may already have reached the recipient. */
export type PriorApplication = {
  opportunityId: string;
  recipientEmail: string;
  opportunity: { company: string; jobTitle: string };
};

/** The application being sent now. */
export type CurrentApplication = { recipientEmail: string; company: string; jobTitle: string };

/**
 * `exact`: same recipient, company and role, so the send is blocked.
 * `same-recipient`: same person, different role, so it needs an extra confirmation.
 */
export type DuplicateResult =
  | { kind: "exact"; opportunityId: string }
  | { kind: "same-recipient"; opportunityId: string }
  | null;

/** Duplicate key: recipient + normalised company + normalised job title. */
export function buildDuplicateKey(application: CurrentApplication): string {
  return [
    application.recipientEmail.toLowerCase(),
    normalizeDuplicateField(application.company),
    normalizeDuplicateField(application.jobTitle),
  ].join("|");
}

/** Compares the current application against earlier attempts, exact matches first. */
export function findPriorApplication(priorApplications: PriorApplication[], current: CurrentApplication): DuplicateResult {
  const currentKey = buildDuplicateKey(current);
  const exact = priorApplications.find((prior) =>
    buildDuplicateKey({ recipientEmail: prior.recipientEmail, ...prior.opportunity }) === currentKey);
  if (exact) return { kind: "exact", opportunityId: exact.opportunityId };

  const sameRecipient = priorApplications.find((prior) =>
    prior.recipientEmail.toLowerCase() === current.recipientEmail.toLowerCase());
  return sameRecipient ? { kind: "same-recipient", opportunityId: sameRecipient.opportunityId } : null;
}
