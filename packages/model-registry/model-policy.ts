/**
 * Free-only model policy. Enforced server-side before any model is routed.
 * A model is eligible when it is on the admin-approved list, or when the
 * live provider catalog proves it is permanently free: a `:free` suffix
 * plus verified zero prompt and completion pricing. A `:free` suffix or
 * trial credit alone is NOT proof of a permanent zero-cost entitlement.
 */

export type ModelEligibility =
  | "approved"
  | "blocked-paid"
  | "blocked-unapproved";

export type ModelDescriptor = {
  /** Provider model identifier, e.g. "meta-llama/llama-3.1-8b-instruct:free". */
  id: string;
  provider: string;
  /** Advertised pricing per million tokens, when the provider publishes it. */
  promptPricePerMillion?: number;
  completionPricePerMillion?: number;
  contextLength?: number;
  supportsToolCalling?: boolean;
  /**
   * True when the model reliably answers plain chat prompts. Tool-only
   * endpoints (HTTP 400 on a plain prompt) and reasoning-burning models
   * (content stays null while the token budget is spent internally) are
   * excluded so failover never lands on a model that cannot reply.
   */
  supportsPlainChat?: boolean;
  /** Optional display name from the live provider catalog. */
  name?: string;
};

/**
 * Permanently approved model ids. The list is empty by default: a model is
 * free when the LIVE provider catalog proves it (zero prompt/completion
 * pricing), not because it was hand-pinned here. Admin runtime approvals
 * extend this set when a model outside the catalog rules is verified.
 */
const APPROVED_FREE_MODELS: ReadonlySet<string> = new Set<string>([
  // OpenRouter's universal free router: zero prompt/completion pricing in
  // the live catalog but no `:free` suffix, so the catalog rule alone
  // cannot approve it and it is pinned here explicitly.
  "openrouter/free",
]);

export function approvedFreeModelIds(): string[] {
  return [...APPROVED_FREE_MODELS, ...runtimeApproved];
}

/** Models that look free but meter to paid usage; never routed. */
const PAID_BLOCKLIST: ReadonlySet<string> = new Set([
  "openai/gpt-4o-mini",
  "openai/gpt-4o",
  "anthropic/claude-3.5-sonnet",
  "anthropic/claude-3-haiku",
]);

export type PolicyDecision = {
  eligibility: ModelEligibility;
  modelId: string;
  reason: string;
};

/** Decide whether a model may be routed for a request. */
export function evaluateModelPolicy(model: ModelDescriptor): PolicyDecision {
  const normalized = model.id.toLowerCase().trim();

  if (model.provider !== "OPENROUTER") {
    return {
      eligibility: "blocked-unapproved",
      modelId: model.id,
      reason: "Only models explicitly approved for OpenRouter are currently eligible.",
    };
  }

  if (PAID_BLOCKLIST.has(normalized)) {
    return {
      eligibility: "blocked-paid",
      modelId: model.id,
      reason: "Model is on the paid blocklist and can never be routed.",
    };
  }

  if (
    (model.promptPricePerMillion ?? 0) > 0 ||
    (model.completionPricePerMillion ?? 0) > 0
  ) {
    return {
      eligibility: "blocked-paid",
      modelId: model.id,
      reason: "Model advertises non-zero pricing; only zero-cost models are eligible.",
    };
  }

  if (APPROVED_FREE_MODELS.has(normalized) || runtimeApproved.has(normalized)) {
    return { eligibility: "approved", modelId: model.id, reason: "Approved free model." };
  }

  // A live catalog descriptor with verified zero pricing and a `:free` id
  // is acceptable evidence of a permanent free tier, so the approved list
  // does not need manual updates for every new model version.
  if (
    normalized.endsWith(":free") &&
    model.promptPricePerMillion === 0 &&
    model.completionPricePerMillion === 0
  ) {
    return {
      eligibility: "approved",
      modelId: model.id,
      reason: "Free model verified against the live provider catalog (zero prompt and completion pricing).",
    };
  }

  return {
    eligibility: "blocked-unapproved",
    modelId: model.id,
    reason: normalized.endsWith(":free")
      ? "Free suffix could not be verified: live catalog pricing was not provided or is non-zero."
      : "Model is not free and not on the admin-approved free list.",
  };
}

/** Convenience check used by the model router before dispatching. */
export function isModelAllowed(model: ModelDescriptor): boolean {
  return evaluateModelPolicy(model).eligibility === "approved";
}

/** Models the router may select from, filtered by the free-only policy. */
export function allowedModels(
  models: readonly ModelDescriptor[],
): ModelDescriptor[] {
  return models.filter(isModelAllowed);
}

/** Admin extension point: allow adding a verified-free model at runtime. */
const runtimeApproved = new Set<string>();
export function approveFreeModel(modelId: string): void {
  const normalized = modelId.toLowerCase().trim();
  if (PAID_BLOCKLIST.has(normalized)) {
    throw new Error("Blocked models can never be approved.");
  }
  runtimeApproved.add(normalized);
}
