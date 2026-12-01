import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { parsePostgresConnection, runPostgresTool } from "./lib/postgres-connection.mjs";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch (cause) {
    if (cause.code === "ENOENT") return false;
    throw cause;
  }
}

async function sha256(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

const databaseUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Set DIRECT_URL or DATABASE_URL in the environment");
}
const backupPath = process.env.BACKUP_PATH;
if (!backupPath || !path.isAbsolute(backupPath)) {
  throw new Error("Set BACKUP_PATH to an absolute path for the backup archive");
}
const manifestPath = `${backupPath}.sha256`;
if (await exists(backupPath) || await exists(manifestPath)) {
  throw new Error("Backup archive or checksum already exists; choose a new BACKUP_PATH");
}

const directory = path.dirname(backupPath);
const temporaryPath = `${backupPath}.${randomUUID()}.partial`;
const temporaryManifestPath = `${manifestPath}.${randomUUID()}.partial`;
try {
  await access(directory);
  const connection = parsePostgresConnection(databaseUrl, "DIRECT_URL or DATABASE_URL");
  runPostgresTool(
    "pg_dump",
    [
      "--format=custom",
      "--no-owner",
      "--no-acl",
      "--file",
      temporaryPath,
      "--host",
      connection.host,
      "--port",
      connection.port,
      "--username",
      connection.env.PGUSER,
      "--dbname",
      connection.database,
    ],
    connection.env,
  );
  const checksum = await sha256(temporaryPath);
  await rename(temporaryPath, backupPath);
  await writeFile(
    temporaryManifestPath,
    `${checksum}  ${path.basename(backupPath)}\n`,
    { flag: "wx", mode: 0o600 },
  );
  await rename(temporaryManifestPath, manifestPath);
  console.log(`Created PostgreSQL custom-format backup: ${backupPath}`);
  console.log(`SHA-256 checksum: ${manifestPath}`);
} finally {
  await rm(temporaryPath, { force: true });
  await rm(temporaryManifestPath, { force: true });
}
