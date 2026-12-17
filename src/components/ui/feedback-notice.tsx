/** A message shown after an action: success, warning or error. */
export type Feedback = { tone: "success" | "warning" | "error"; text: string };

const TONE_CLASSES: Record<Feedback["tone"], string> = {
  success: "notice",
  warning: "notice notice-warning",
  error: "notice notice-error",
};

/** Renders feedback in a polite live region so screen readers announce it. */
export function FeedbackNotice({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null;
  return <div className={TONE_CLASSES[feedback.tone]} role="status" aria-live="polite">{feedback.text}</div>;
}
