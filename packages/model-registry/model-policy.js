/**
 * Strict free-only model policy. Enforced server-side before any model
 * is routed: models are eligible only when explicitly approved by an
 * admin after a pricing/entitlement check. A `:free` suffix or trial
 * credit alone is NOT proof of a permanent zero-cost entitlement.
 */
/** Admin-maintained catalog of permanently free, verified models. */
const APPROVED_FREE_MODELS = new Set([
    // Verified free OpenRouter models (documented permanent :free variants).
    "meta-llama/llama-3.3-70b-instruct:free",
    "deepseek/deepseek-chat-v3-0324:free",
    "qwen/qwen-2.5-72b-instruct:free",
    "google/gemini-2.0-flash-exp:free",
    "mistralai/mistral-7b-instruct:free",
]);
export function approvedFreeModelIds() {
    return [...APPROVED_FREE_MODELS, ...runtimeApproved];
}
/** Models that look free but meter to paid usage; never routed. */
const PAID_BLOCKLIST = new Set([
    "openai/gpt-4o-mini",
    "openai/gpt-4o",
    "anthropic/claude-3.5-sonnet",
    "anthropic/claude-3-haiku",
]);
/** Decide whether a model may be routed for a request. */
export function evaluateModelPolicy(model) {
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
    if ((model.promptPricePerMillion ?? 0) > 0 ||
        (model.completionPricePerMillion ?? 0) > 0) {
        return {
            eligibility: "blocked-paid",
            modelId: model.id,
            reason: "Model advertises non-zero pricing; only zero-cost models are eligible.",
        };
    }
    if (!APPROVED_FREE_MODELS.has(normalized) && !runtimeApproved.has(normalized)) {
        return {
            eligibility: "blocked-unapproved",
            modelId: model.id,
            reason: "Model is not on the admin-approved free list. A ':free' suffix alone is not proof of a permanent zero-cost entitlement.",
        };
    }
    return {
        eligibility: "approved",
        modelId: model.id,
        reason: "Approved free model.",
    };
}
/** Convenience check used by the model router before dispatching. */
export function isModelAllowed(model) {
    return evaluateModelPolicy(model).eligibility === "approved";
}
/** Models the router may select from, filtered by the free-only policy. */
export function allowedModels(models) {
    return models.filter(isModelAllowed);
}
/** Admin extension point: allow adding a verified-free model at runtime. */
const runtimeApproved = new Set();
export function approveFreeModel(modelId) {
    const normalized = modelId.toLowerCase().trim();
    if (PAID_BLOCKLIST.has(normalized)) {
        throw new Error("Blocked models can never be approved.");
    }
    runtimeApproved.add(normalized);
}
