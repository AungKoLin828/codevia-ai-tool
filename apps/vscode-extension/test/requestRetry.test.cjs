const assert = require("node:assert/strict");
const test = require("node:test");
const { isRetryableAiError } = require("../out/requestRetry.js");

test("retries transient assistant API errors", () => {
  for (const message of [
    "The request timed out.",
    "Model unavailable (HTTP 429)",
    "Internal server error (HTTP 503)",
    "The connection could not be established.",
    "Network error: ECONNRESET",
  ]) {
    assert.equal(isRetryableAiError(new Error(message)), true, message);
  }
  assert.equal(isRetryableAiError(new TypeError("fetch failed")), true);
});

test("does not retry non-transient assistant API errors", () => {
  assert.equal(
    isRetryableAiError(new Error("Your session is missing (HTTP 401)")),
    false,
  );
  assert.equal(isRetryableAiError(new Error("Invalid request (HTTP 400)")), false);
  assert.equal(isRetryableAiError(undefined), false);
});
