import { createHash } from "node:crypto";
import { createReadStream, readFile } from "node:fs";
import path from "node:path";
import { runPostgresTool } from "./postgres-connection.mjs";

const REQUIRED_TABLES = [
  "Project",
  "ProjectMemory",
  "WorkflowRun",
  "Skill",
  "MCPServer",
  "MCPTool",
  "AgentRun",
  "UsageRecord",
  "ProviderHealth",
];

async function sha256(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

export async function verifyBackupArchive(backupPath) {
  if (!path.isAbsolute(backupPath)) {
    throw new Error("Backup path must be absolute");
  }
  const manifest = await readFile(`${backupPath}.sha256`, "utf8");
  const expected = manifest.match(/^([a-f0-9]{64})\s{2}(.+)\r?\n?$/i);
  if (!expected || expected[2] !== path.basename(backupPath)) {
    throw new Error("Backup checksum file is invalid or does not match BACKUP_PATH");
  }
  const actual = await sha256(backupPath);
  if (actual.toLowerCase() !== expected[1].toLowerCase()) {
    throw new Error("Backup checksum verification failed");
  }

  const archiveListing = runPostgresTool("pg_restore", ["--list", backupPath], process.env);
  const missing = REQUIRED_TABLES.filter(
    (table) => !new RegExp(`\\b${table}\\b`).test(archiveListing),
  );
  if (missing.length) {
    throw new Error(`Backup archive is missing expected tables: ${missing.join(", ")}`);
  }
}
