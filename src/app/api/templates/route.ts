import { NextResponse } from "next/server";
import { listTemplates } from "@/lib/templates/template-service";

/** GET /api/templates: the three category templates with placeholder status. */
export async function GET() {
  return NextResponse.json(await listTemplates());
}
