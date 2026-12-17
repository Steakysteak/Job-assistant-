/** Total tries including the first one. */
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 15_000;

/** HTTP statuses worth retrying: rate limiting and server-side failures. */
const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

type RetryOptions = {
  wait?: (milliseconds: number) => Promise<void>;
  isRetryable?: (error: unknown) => boolean;
};

/**
 * Runs `operation`, retrying transient failures with exponential backoff
 * (1s, 2s, … capped at 15s) up to MAX_ATTEMPTS. Permanent errors such as
 * 400/401/404 are rethrown immediately. Use only for idempotent reads, never for sends.
 */
export async function retryTransientFailures<T>(operation: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const wait = options.wait ?? sleep;
  const isRetryable = options.isRetryable ?? isTransientError;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= MAX_ATTEMPTS || !isRetryable(error)) throw error;
      await wait(Math.min(BASE_DELAY_MS * 2 ** (attempt - 1), MAX_DELAY_MS));
    }
  }
}

/** Network errors (no HTTP status) and retryable HTTP statuses are transient. */
export function isTransientError(error: unknown): boolean {
  const httpStatus = (error as { response?: { status?: number } })?.response?.status;
  return httpStatus === undefined || RETRYABLE_HTTP_STATUSES.has(httpStatus);
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
