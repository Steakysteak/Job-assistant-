import { NextResponse } from "next/server";
import { jsonError, parseJsonBody, rejectUntrustedMutation, type IdRouteContext } from "@/lib/http/route-helpers";
import {
  applyReviewCorrections,
  getOpportunityDetail,
  OpportunityStateError,
  reviewCorrectionsSchema,
} from "@/lib/opportunities/opportunity-service";

/** GET /api/opportunities/:id: full record with send attempts. */
export async function GET(_request: Request, context: IdRouteContext) {
  const { id } = await context.params;
  const opportunity = await getOpportunityDetail(id);
  return opportunity ? NextResponse.json(opportunity) : jsonError("Opportunity not found.", 404);
}

/** PATCH /api/opportunities/:id: save the user's corrections from the review page. */
export async function PATCH(request: Request, context: IdRouteContext) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { data, errorResponse } = await parseJsonBody(request, reviewCorrectionsSchema, "Some reviewed fields are invalid.");
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  try {
    return NextResponse.json(await applyReviewCorrections(id, data));
  } catch (error) {
    if (error instanceof OpportunityStateError) return jsonError(error.message, 404);
    throw error;
  }
}
