import { NextResponse, type NextRequest } from "next/server";
import { buildHistoryCsv } from "@/lib/opportunities/history-csv";
import { findHistory, parseHistoryFilters, toHistoryRow } from "@/lib/opportunities/history";

/** GET /api/history: filtered history as JSON, or as a CSV download with `format=csv`. */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const records = await findHistory(parseHistoryFilters(searchParams));
  if (searchParams.get("format") === "csv") {
    return new NextResponse(buildHistoryCsv(records), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": "attachment; filename=job-application-history.csv",
      },
    });
  }
  return NextResponse.json(records.map(toHistoryRow));
}
