import { NextResponse } from "next/server";
import { getGmailConnectionStatus } from "@/lib/gmail/connection";

/** GET /api/gmail/status: connection and scope flags only, never tokens. */
export async function GET() {
  return NextResponse.json(await getGmailConnectionStatus());
}
