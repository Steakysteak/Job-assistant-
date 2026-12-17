/**
 * A pluggable intake adapter. Every source must use an approved channel
 * (manual input, the user's own mailbox, an official API or RSS) and must
 * only create PENDING_REVIEW opportunities. Sources never send email.
 */
export interface IngestionSource {
  /** Short name used in logs. */
  readonly name: string;
  /** Polls the source if its schedule says it is due; otherwise returns immediately. */
  pollIfDue(now: Date): Promise<void>;
}
