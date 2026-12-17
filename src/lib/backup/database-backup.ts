import { mkdir, readdir, readFile, unlink } from "node:fs/promises";
import { join, resolve } from "node:path";
import { prisma } from "../db";

const BACKUP_DIRECTORY = resolve("backups");
const BACKUP_PREFIX = "job-assistant-";
/** Older snapshots beyond this count are deleted so the folder does not grow forever. */
const BACKUPS_TO_KEEP = 10;

/**
 * Writes a consistent snapshot with SQLite `VACUUM INTO` (safe while the app
 * and worker are running), prunes old snapshots, and returns the new file.
 */
export async function createDatabaseBackup(): Promise<{ fileName: string; bytes: Buffer }> {
  await mkdir(BACKUP_DIRECTORY, { recursive: true, mode: 0o700 });
  const fileName = `${BACKUP_PREFIX}${new Date().toISOString().replaceAll(/[:.]/g, "-")}.db`;
  const backupPath = join(BACKUP_DIRECTORY, fileName);
  await prisma.$executeRaw`VACUUM INTO ${backupPath}`;
  await pruneOldBackups();
  return { fileName, bytes: await readFile(backupPath) };
}

/** Deletes all but the newest BACKUPS_TO_KEEP snapshots. Names sort by timestamp. */
async function pruneOldBackups(): Promise<void> {
  const snapshots = (await readdir(BACKUP_DIRECTORY)).filter((name) => name.startsWith(BACKUP_PREFIX)).sort();
  const outdated = snapshots.slice(0, Math.max(0, snapshots.length - BACKUPS_TO_KEEP));
  await Promise.all(outdated.map((name) => unlink(join(BACKUP_DIRECTORY, name)).catch(() => undefined)));
}
