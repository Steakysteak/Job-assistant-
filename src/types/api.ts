/**
 * JSON shapes returned by the API routes, as the browser sees them
 * (dates arrive as ISO strings). Shared by the API client, hooks and components.
 */

export type OpportunityListItem = {
  id: string;
  source: string;
  jobTitle: string;
  company: string;
  recipientEmail: string | null;
  category: string;
  status: string;
  createdAt: string;
  extractedEmailCount?: number;
};

export type SendAttempt = {
  id: string;
  status: string;
  recipientEmail: string;
  gmailMessageId: string | null;
  errorMessageSafe: string | null;
  sentAt: string | null;
  createdAt: string;
};

export type OpportunityDetail = {
  id: string;
  source: string;
  sourceReference: string | null;
  rawText: string;
  allExtractedEmails: string[];
  recipientEmail: string | null;
  jobTitle: string;
  company: string;
  location: string;
  workMode: string;
  experience: string;
  technologies: string[];
  category: string;
  classificationConfidence: number;
  classificationExplanation: string;
  matchedSignals: string[];
  status: string;
  createdAt: string;
  sends: SendAttempt[];
};

/** Fields the review form edits. */
export type ReviewDraft = Pick<OpportunityDetail, "recipientEmail" | "jobTitle" | "company" | "location" | "workMode" | "experience" | "category"> & {
  technologiesText: string;
};

export type EmailTemplate = {
  id: string;
  category: string;
  name: string;
  subject: string;
  body: string;
  isActive: boolean;
  configured: boolean;
  unresolvedPlaceholders: string[];
};

export type AppSettings = {
  dailySendCap: number;
  sendCooldownSeconds: number;
  ingestionEnabled: boolean;
  query: string;
  pollIntervalMinutes: number;
};

/** The resume PDF attached to every application, from `RESUME_PATH`. */
export type ResumeStatus = {
  isConfigured: boolean;
  fileName: string | null;
  sizeBytes: number | null;
  problem: string | null;
};

export type GmailStatus = {
  isOAuthConfigured: boolean;
  connected: boolean;
  hasSendScope: boolean;
  hasReadScope: boolean;
  ingestionEnabled: boolean;
};

export type WorkerStatus = {
  isEnabled: boolean;
  isPaused: boolean;
  pollIntervalMinutes: number;
  query: string;
  lastAttemptAt: string | null;
  lastSuccessfulPollAt: string | null;
  nextPollAt: string | null;
  lastErrorSafe: string | null;
  lastHeartbeatAt: string | null;
  isProcessRunning: boolean;
};

export type SetupStep = {
  key: string;
  label: string;
  detail: string;
  isDone: boolean;
  actionHref: string;
  actionLabel: string;
  isOptional: boolean;
};

export type UncertainSend = {
  id: string;
  status: string;
  recipientEmail: string;
  subjectSnapshot: string;
  createdAt: string;
  errorMessageSafe: string | null;
  opportunity: { id: string; jobTitle: string; company: string };
};

export type ActionQueue = {
  needsCategory: OpportunityListItem[];
  readyToSend: OpportunityListItem[];
  pendingReview: OpportunityListItem[];
  failed: OpportunityListItem[];
  uncertainSends: UncertainSend[];
};

export type DashboardOverview = {
  summary: { countsByStatus: Record<string, number>; needsCategory: number; needsDetails: number; newGmailLeads: number };
  gmail: GmailStatus;
  worker: WorkerStatus;
  sendBudget: { sentToday: number; dailySendCap: number; lastSentAt: string | null };
  setupChecklist: SetupStep[];
  actionQueue: ActionQueue;
};

export type HistoryRow = {
  id: string;
  createdAt: string;
  recipientEmail: string | null;
  company: string;
  jobTitle: string;
  category: string;
  status: string;
  sends: Array<{ status: string; gmailMessageId: string | null; sentAt: string | null; errorMessageSafe: string | null }>;
};

/** Result of a send request: confirmed, refused, or uncertain. */
export type SendResponse = {
  status?: "SENT" | "FAILED" | "UNKNOWN";
  gmailMessageId?: string;
  error?: string;
  warning?: string;
  existingOpportunityId?: string;
};
