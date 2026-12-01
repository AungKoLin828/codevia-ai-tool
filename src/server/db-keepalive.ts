const RETRYABLE_DATABASE_CODES = new Set([
  "08001",
  "08003",
  "08006",
  "57P01",
  "57P02",
  "57P03",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "P1001",
  "P1002",
  "P1017",
  "P2024",
]);
const MAX_ATTEMPTS = 3;

function isRetryableDatabaseError(error: unknown): boolean {
  const messages: string[] = [];
  const seen = new Set<object>();
  let current = error;
  while (current !== null && typeof current === "object" && !seen.has(current)) {
    seen.add(current);
    const value = current as {
      cause?: unknown;
      code?: unknown;
      message?: unknown;
    };
    if (
      typeof value.code === "string" &&
      RETRYABLE_DATABASE_CODES.has(value.code.toUpperCase())
    ) {
      return true;
    }
    if (typeof value.message === "string") {
      messages.push(value.message.toLowerCase());
    }
    current = value.cause;
  }
  const message = messages.join(" ");
  return [
    "connection terminated",
    "connection timeout",
    "connection refused",
    "could not connect",
    "temporary failure in name resolution",
    "no route to host",
    "socket hang up",
  ].some((phrase) => message.includes(phrase));
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function runDatabaseKeepalive(
  query: () => Promise<unknown>,
  delay: (milliseconds: number) => Promise<void> = wait,
): Promise<{ attempts: number }> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      await query();
      return { attempts: attempt };
    } catch (error) {
      if (attempt === MAX_ATTEMPTS || !isRetryableDatabaseError(error)) {
        throw error;
      }
      await delay(500 * 2 ** (attempt - 1));
    }
  }
  throw new Error("Database keepalive exhausted its retries");
}
