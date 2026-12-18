import { NextResponse } from "next/server";
import { readResumeStatus } from "@/lib/resume/resume-attachment";

/** GET /api/resume/status: the resume file attached to applications (name and size only). */
export async function GET() {
  return NextResponse.json(await readResumeStatus());
}
