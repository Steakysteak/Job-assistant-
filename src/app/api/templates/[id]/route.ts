import { NextResponse } from "next/server";
import { jsonError, parseJsonBody, rejectUntrustedMutation, type IdRouteContext } from "@/lib/http/route-helpers";
import { templateInputSchema, updateTemplate } from "@/lib/templates/template-service";

/** PUT /api/templates/:id: save name, subject, body and active flag exactly as typed. */
export async function PUT(request: Request, context: IdRouteContext) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { data, errorResponse } = await parseJsonBody(request, templateInputSchema, "Template fields are invalid. The subject must be one line.");
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  const updated = await updateTemplate(id, data);
  return updated ? NextResponse.json(updated) : jsonError("Template not found.", 404);
}
