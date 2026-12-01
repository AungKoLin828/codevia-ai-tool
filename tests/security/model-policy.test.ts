import assert from "node:assert/strict";
import test from "node:test";
import {
  evaluateModelPolicy,
  isModelAllowed,
  allowedModels,
  approveFreeModel,
} from "../../packages/model-registry/index.js";

test("approved free models are allowed", () => {
  const decision = evaluateModelPolicy({
    id: "meta-llama/llama-3.3-70b-instruct:free",
    provider: "OPENROUTER",
  });
  assert.equal(decision.eligibility, "approved");
  assert.equal(isModelAllowed({ id: "deepseek/deepseek-chat-v3-0324:free", provider: "OPENROUTER" }), true);
});

test("a :free suffix alone does not prove eligibility", () => {
  const decision = evaluateModelPolicy({
    id: "some-vendor/new-model:free",
    provider: "OPENROUTER",
  });
  assert.equal(decision.eligibility, "blocked-unapproved");
});

test("a model approved for OpenRouter cannot be used with another provider", () => {
  const decision = evaluateModelPolicy({
    id: "meta-llama/llama-3.3-70b-instruct:free",
    provider: "OPENAI",
  });
  assert.equal(decision.eligibility, "blocked-unapproved");
});

test("advertised pricing blocks a model even with a :free suffix", () => {
  const decision = evaluateModelPolicy({
    id: "some-vendor/new-model:free",
    provider: "OPENROUTER",
    promptPricePerMillion: 0.05,
  });
  assert.equal(decision.eligibility, "blocked-paid");
});

test("blocklisted paid models can never be approved", () => {
  const decision = evaluateModelPolicy({ id: "openai/gpt-4o", provider: "OPENROUTER" });
  assert.equal(decision.eligibility, "blocked-paid");
  assert.throws(() => approveFreeModel("openai/gpt-4o"));
});

test("admin approval makes a new model eligible", () => {
  assert.equal(
    isModelAllowed({ id: "vendor/verified-free-model", provider: "OPENROUTER" }),
    false,
  );
  approveFreeModel("vendor/verified-free-model");
  assert.equal(
    isModelAllowed({ id: "vendor/verified-free-model", provider: "OPENROUTER" }),
    true,
  );
});

test("allowedModels filters to approved only", () => {
  const models = allowedModels([
    { id: "meta-llama/llama-3.3-70b-instruct:free", provider: "OPENROUTER" },
    { id: "openai/gpt-4o-mini", provider: "OPENROUTER" },
    { id: "not-approved/model", provider: "OPENROUTER" },
  ]);
  assert.equal(models.length, 1);
  assert.equal(models[0].id, "meta-llama/llama-3.3-70b-instruct:free");
});
