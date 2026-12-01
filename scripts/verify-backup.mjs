import path from "node:path";
import { verifyBackupArchive } from "./lib/backup-archive.mjs";

const backupPath = process.env.BACKUP_PATH;
if (!backupPath || !path.isAbsolute(backupPath)) {
  throw new Error("Set BACKUP_PATH to the absolute path of a backup archive");
}
await verifyBackupArchive(backupPath);
console.log("Backup checksum and PostgreSQL archive contents verified.");
