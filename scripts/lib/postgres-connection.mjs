import { spawnSync } from "node:child_process";
import "dotenv/config";

export function parsePostgresConnection(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} must be a PostgreSQL connection URL`);
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    !url.pathname.slice(1)
  ) {
    throw new Error(`${label} must include a PostgreSQL host, username and database`);
  }

  const env = {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
  };
  const sslMode = url.searchParams.get("sslmode");
  if (sslMode) env.PGSSLMODE = sslMode;
  return {
    env,
    host: url.hostname,
    port: url.port || "5432",
    database: decodeURIComponent(url.pathname.slice(1)),
  };
}

export function runPostgresTool(command, args, env) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    env,
    windowsHide: true,
  });
  if (result.error) {
    if (result.error.code === "ENOENT") {
      throw new Error(`${command} is required; install PostgreSQL client tools and add them to PATH`);
    }
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(result.stderr?.trim() || `${command} exited with code ${result.status}`);
  }
  return result.stdout ?? "";
}
