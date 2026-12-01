/** True for transient failures worth retrying: network errors, timeouts, and 429/5xx. */
export function isRetryableAiError(cause: unknown): boolean {
  if (cause instanceof TypeError) return true;
  const message = cause instanceof Error ? cause.message.toLowerCase() : "";
  if (!message) return false;
  return (
    message.includes("timed out") ||
    message.includes("timeout") ||
    message.includes("http 429") ||
    /http 5\d\d/.test(message) ||
    message.includes("connection could not be established") ||
    message.includes("econnreset") ||
    message.includes("enotfound") ||
    message.includes("fetch failed")
  );
}
