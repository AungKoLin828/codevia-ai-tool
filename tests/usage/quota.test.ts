import assert from "node:assert/strict";
import test from "node:test";
import {
  estimateTextTokens,
  parseDailyAIQuotaLimits,
} from "../../src/server/usage.js";

test("daily AI quota settings use bounded defaults and explicit limits", () => {
  assert.deepEqual(parseDailyAIQuotaLimits({}), {
    requests: 100,
    tokens: 100_000,
    outputTokensPerRequest: 2_048,
    embeddingItems: 5_000,
  });
  assert.deepEqual(
    parseDailyAIQuotaLimits({
      AI_DAILY_REQUEST_LIMIT: "5",
      AI_DAILY_TOKEN_LIMIT: "8000",
      AI_MAX_OUTPUT_TOKENS: "256",
      AI_DAILY_EMBEDDING_ITEM_LIMIT: "120",
    }),
    {
      requests: 5,
      tokens: 8000,
      outputTokensPerRequest: 256,
      embeddingItems: 120,
    },
  );
  assert.throws(
    () => parseDailyAIQuotaLimits({ AI_DAILY_REQUEST_LIMIT: "0" }),
    /AI_DAILY_REQUEST_LIMIT/,
  );
});

test("token reservation estimate is positive and bounded by content length", () => {
  assert.equal(estimateTextTokens(""), 1);
  assert.equal(estimateTextTokens("12345678"), 2);
});
