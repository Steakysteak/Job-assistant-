import { InvalidMailHeaderError } from "./mime";
import { GmailConnectionError } from "./oauth";

/** Safe-to-store summary of a failed send. `UNKNOWN` means the email may have gone out. */
export type SafeSendFailure = { status: "FAILED" | "UNKNOWN"; errorCode: string; message: string };

/** Network errors raised before a connection exists, so the request certainly never reached Gmail. */
const PRE_CONNECTION_ERROR_CODES = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED"]);

/**
 * Maps any error from the send path to a stored outcome. Anything that might
 * have reached Gmail without a confirmed answer is UNKNOWN, never FAILED,
 * so it is never retried blindly.
 */
export function classifySendFailure(error: unknown): SafeSendFailure {
  if (error instanceof GmailConnectionError || isRevokedGrant(error)) {
    return failed("GMAIL_RECONNECT_REQUIRED", "Gmail authorization is unavailable or expired. Reconnect from Settings.");
  }
  if (error instanceof InvalidMailHeaderError) {
    return failed("INVALID_HEADER", error.message);
  }
  const httpStatus = readHttpStatus(error);
  if (httpStatus === 401 || httpStatus === 403) {
    return failed("GMAIL_RECONNECT_REQUIRED", "Gmail authorization failed. Reconnect from Settings.");
  }
  if (httpStatus === 429) {
    return failed("GMAIL_RATE_LIMITED", "Gmail rate limit reached. Wait before trying again.");
  }
  if (httpStatus && httpStatus < 500) {
    return failed("GMAIL_API_REJECTED", "Gmail rejected the request. Review the message and try again.");
  }
  if (PRE_CONNECTION_ERROR_CODES.has(readErrorCode(error))) {
    return failed("NETWORK_UNAVAILABLE", "Could not reach Gmail. Check your internet connection and try again.");
  }
  return {
    status: "UNKNOWN",
    errorCode: "GMAIL_RESULT_UNCERTAIN",
    message: "Gmail could not confirm the send result. Check Gmail Sent, then record the outcome on this page.",
  };
}

function failed(errorCode: string, message: string): SafeSendFailure {
  return { status: "FAILED", errorCode, message };
}

/** Google answers `invalid_grant` when a refresh token was revoked or expired. */
function isRevokedGrant(error: unknown): boolean {
  const data = (error as { response?: { data?: { error?: unknown } } })?.response?.data;
  return data?.error === "invalid_grant";
}

function readHttpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

function readErrorCode(error: unknown): string {
  const code = (error as { code?: unknown })?.code;
  return typeof code === "string" ? code : "";
}
