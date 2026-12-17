import { NextResponse } from "next/server";
import { jsonError, rejectUntrustedMutation, type IdRouteContext } from "@/lib/http/route-helpers";
import { ignoreOpportunity, OpportunityStateError, restoreOpportunity } from "@/lib/opportunities/opportunity-service";

/** POST /api/opportunities/:id/ignore: move an opportunity out of the review queue. */
export async function POST(request: Request, context: IdRouteContext) {
  return runStateChange(request, context, ignoreOpportunity);
}

/** DELETE /api/opportunities/:id/ignore: bring an ignored opportunity back into review. */
export async function DELETE(request: Request, context: IdRouteContext) {
  return runStateChange(request, context, restoreOpportunity);
}

async function runStateChange(request: Request, context: IdRouteContext, change: (id: string) => Promise<{ status: string }>) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { id } = await context.params;
  try {
    const updated = await change(id);
    return NextResponse.json({ status: updated.status });
  } catch (error) {
    if (error instanceof OpportunityStateError) return jsonError(error.message, 409);
    throw error;
  }
}
