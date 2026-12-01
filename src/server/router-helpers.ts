/**
 * Small helpers shared by route modules. Kept separate from router.ts
 * so service modules can import them without a circular dependency.
 */
import type { Provider } from "./ai.js";

/** True only for the three supported provider identifiers. */
export function isAIProvider(value: unknown): value is Provider {
  return value === "OPENROUTER" || value === "OPENAI" || value === "CUSTOM";
}
