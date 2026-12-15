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
    id: "meta/muse-ember-1.1:free",
    provider: "OPENROUTER",
  });
  assert.equal(decision.eligibility, "approved");
  assert.equal(isModelAllowed({ id: "google/gemma-4-31b-it:free", provider: "OPENROUTER" }), true);
});

test("a :free suffix alone does not prove eligibility", () => {
  const decision = evaluateModelPolicy({
    id: "some-vendor/new-model:free",
    provider: "OPENROUTER",
  });
  assert.equal(decision.eligibility, "blocked-unapproved");
});

test("a :free model with verified zero pricing is eligible without approval", () => {
  const decision = evaluateModelPolicy({
    id: "qwen/qwen3-coder:free",
    provider: "OPENROUTER",
    promptPricePerMillion: 0,
    completionPricePerMillion: 0,
  });
  assert.equal(decision.eligibility, "approved");
});

test("missing pricing evidence keeps a :free model blocked", () => {
  const decision = evaluateModelPolicy({
    id: "vendor/unverified:free",
    provider: "OPENROUTER",
    promptPricePerMillion: 0,
  });
  assert.equal(decision.eligibility, "blocked-unapproved");
  assert.equal(
    isModelAllowed({ id: "vendor/unverified:free", provider: "OPENROUTER" }),
    false,
  );
});

test("verified-free models stay blocked for other providers", () => {
  const decision = evaluateModelPolicy({
    id: "qwen/qwen3-coder:free",
    provider: "CUSTOM",
    promptPricePerMillion: 0,
    completionPricePerMillion: 0,
  });
  assert.equal(decision.eligibility, "blocked-unapproved");
});

test("a model approved for OpenRouter cannot be used with another provider", () => {
  const decision = evaluateModelPolicy({
    id: "meta/muse-ember-1.1:free",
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
    { id: "meta/muse-ember-1.1:free", provider: "OPENROUTER" },
    { id: "qwen/qwen3-coder:free", provider: "OPENROUTER", promptPricePerMillion: 0, completionPricePerMillion: 0 },
    { id: "openai/gpt-4o-mini", provider: "OPENROUTER" },
    { id: "not-approved/model", provider: "OPENROUTER" },
  ]);
  const ids = models.map((model) => model.id);
  assert.ok(ids.includes("meta/muse-ember-1.1:free"));
  assert.ok(ids.includes("qwen/qwen3-coder:free"));
  assert.ok(!ids.includes("openai/gpt-4o-mini"));
  assert.ok(!ids.includes("not-approved/model"));
});
