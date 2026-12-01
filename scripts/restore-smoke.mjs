import path from "node:path";
import { verifyBackupArchive } from "./lib/backup-archive.mjs";
import { parsePostgresConnection, runPostgresTool } from "./lib/postgres-connection.mjs";

const backupPath = process.env.BACKUP_PATH;
if (!backupPath || !path.isAbsolute(backupPath)) {
  throw new Error("Set BACKUP_PATH to the absolute path of a verified backup archive");
}
if (process.env.CONFIRM_EMPTY_RESTORE_TARGET !== "YES") {
  throw new Error("Set CONFIRM_EMPTY_RESTORE_TARGET=YES only for a disposable, empty restore database");
}
const restoreUrl = process.env.RESTORE_DATABASE_URL;
if (!restoreUrl) {
  throw new Error("Set RESTORE_DATABASE_URL to a disposable PostgreSQL restore database");
}
const target = parsePostgresConnection(restoreUrl, "RESTORE_DATABASE_URL");
const sourceUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (sourceUrl) {
  const source = parsePostgresConnection(sourceUrl, "DIRECT_URL or DATABASE_URL");
  if (
    target.host.toLowerCase() === source.host.toLowerCase() &&
    target.port === source.port &&
    target.database === source.database
  ) {
    throw new Error("Restore target must not be the configured source database");
  }
}

await verifyBackupArchive(backupPath);
const psqlArgs = [
  "-X",
  "--no-psqlrc",
  "--tuples-only",
  "--no-align",
  "--set",
  "ON_ERROR_STOP=1",
  "--command",
];
const tableCountQuery = `
  SELECT COUNT(*)
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')
    AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_toast%';
`;
const existingTableCount = runPostgresTool(
  "psql",
  [...psqlArgs, tableCountQuery, "--dbname", target.database],
  target.env,
).trim();
if (existingTableCount !== "0") {
  throw new Error("Restore target is not empty; use a new disposable database");
}

runPostgresTool(
  "pg_restore",
  [
    "--exit-on-error",
    "--no-owner",
    "--no-acl",
    "--dbname",
    target.database,
    backupPath,
  ],
  target.env,
);
const requiredTableQuery = `
  SELECT COUNT(*)
  FROM (VALUES
    ('Project'), ('ProjectMemory'), ('WorkflowRun'), ('Skill'),
    ('MCPServer'), ('MCPTool'), ('AgentRun'), ('UsageRecord'),
    ('ProviderHealth')
  ) AS required(name)
  WHERE to_regclass(format('public.%I', name)) IS NULL;
`;
const missingTableCount = runPostgresTool(
  "psql",
  [...psqlArgs, requiredTableQuery, "--dbname", target.database],
  target.env,
).trim();
if (missingTableCount !== "0") {
  throw new Error("Restore completed but required application tables are missing");
}
console.log("Disposable-database restore smoke test passed.");
