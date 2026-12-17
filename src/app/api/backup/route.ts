import { NextResponse } from "next/server";
import { createDatabaseBackup } from "@/lib/backup/database-backup";
import { jsonError } from "@/lib/http/route-helpers";

/** GET /api/backup: consistent SQLite snapshot as a download (also kept in ./backups). */
export async function GET() {
  try {
    const backup = await createDatabaseBackup();
    return new NextResponse(new Uint8Array(backup.bytes), {
      headers: {
        "content-type": "application/vnd.sqlite3",
        "content-disposition": `attachment; filename="${backup.fileName}"`,
      },
    });
  } catch {
    return jsonError("The local database backup could not be created.", 500);
  }
}
