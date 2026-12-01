/** True only for the three supported provider identifiers. */
export function isAIProvider(value) {
    return value === "OPENROUTER" || value === "OPENAI" || value === "CUSTOM";
}
