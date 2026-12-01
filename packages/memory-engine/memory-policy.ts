/**
 * Memory engine: shared, policy-filtered project/user memory.
 * Storage stays in the database (server side); this module holds the
 * language-agnostic policy rules and relevance helpers both the web
 * app and VS Code extension go through.
 */

export type MemoryCategory =
  | "user-preference"
  | "project-convention"
  | "conversation-context"
  | "task-progress";

export type MemoryRecord = {
  id: string;
  category: MemoryCategory;
  content: string;
  projectId?: string | null;
  userId?: string | null;
  createdAt?: Date | string;
  expiresAt?: Date | string | null;
};

/** Secrets must never be stored in memory. */
const SECRET_PATTERNS: RegExp[] = [
  /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}\b/, // API keys
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/, // GitHub tokens
  /\beyJ[A-Za-z0-9_-]{20,}\b/, // JWTs
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:api[_-]?key|secret|password|passwd|bearer)\s*[:=]\s*\S+/i,
];

/** True when the content contains something that must not be remembered. */
export function containsSecret(content: string): boolean {
  return SECRET_PATTERNS.some((pattern) => pattern.test(content));
}

/** Max size of one memory entry. */
export const MAX_MEMORY_LENGTH = 4000;

/** Validate a memory write against the privacy policy. Throws on violation. */
export function assertMemoryAllowed(content: string): void {
  if (!content.trim()) {
    throw new Error("Memory content is required");
  }
  if (content.length > MAX_MEMORY_LENGTH) {
    throw new Error(`Memory content must be ${MAX_MEMORY_LENGTH} characters or fewer`);
  }
  if (containsSecret(content)) {
    throw new Error("Memory content appears to contain a credential or secret and was rejected");
  }
}

/** Filter expired memories out of a retrieval result. */
export function filterExpired(memories: readonly MemoryRecord[], now = new Date()): MemoryRecord[] {
  return memories.filter((memory) => {
    if (!memory.expiresAt) return true;
    return new Date(memory.expiresAt) > now;
  });
}

/** Rank memories by simple term overlap with the query. */
export function rankByRelevance(
  memories: readonly MemoryRecord[],
  query: string,
  limit = 8,
): MemoryRecord[] {
  const terms = query
    .toLowerCase()
    .split(/\W+/)
    .filter((term) => term.length > 2);
  if (!terms.length) return memories.slice(0, limit).map((m) => m);
  const scored = memories.map((memory) => {
    const lowered = memory.content.toLowerCase();
    const score = terms.reduce(
      (sum, term) => (lowered.includes(term) ? sum + 1 : sum),
      0,
    );
    return { memory, score };
  });
  return scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.memory);
}

/** Build a compact system-context block from selected memories. */
export function formatMemoryContext(memories: readonly MemoryRecord[]): string {
  if (!memories.length) return "";
  const lines = memories.map((memory) => `- [${memory.category}] ${memory.content}`);
  return `Relevant remembered context:\n${lines.join("\n")}`;
}
