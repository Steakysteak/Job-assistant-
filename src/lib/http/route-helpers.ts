import { NextResponse } from "next/server";
import type { z } from "zod";
import { isTrustedLocalMutation } from "../security/local-request";

/** Second argument Next.js passes to handlers under an `[id]` segment. */
export type IdRouteContext = { params: Promise<{ id: string }> };

/** JSON error body with a consistent `{ error, ...extra }` shape. */
export function jsonError(message: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/** Returns a 403 response for cross-site or non-loopback mutations, or null when allowed. */
export function rejectUntrustedMutation(request: Request): NextResponse | null {
  return isTrustedLocalMutation(request)
    ? null
    : jsonError("Requests must come from this local app.", 403);
}

/**
 * Parses and validates a JSON body. Returns either the typed data or a ready
 * 400 response carrying `invalidMessage`, so handlers stay linear.
 */
export async function parseJsonBody<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
  invalidMessage: string,
): Promise<{ data: z.infer<Schema>; errorResponse?: undefined } | { data?: undefined; errorResponse: NextResponse }> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success
    ? { data: parsed.data }
    : { errorResponse: jsonError(invalidMessage, 400) };
}
