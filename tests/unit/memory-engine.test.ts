import assert from "node:assert/strict";
import test from "node:test";
import {
  containsSecret,
  assertMemoryAllowed,
  filterExpired,
  rankByRelevance,
  formatMemoryContext,
} from "../../packages/memory-engine/index.js";

test("rejects memories containing secrets", () => {
  assert.equal(containsSecret("my key is sk-abc123def456ghijkl"), true);
  assert.equal(containsSecret("token ghp_abcdefghijklmnopqrst"), true);
  assert.equal(containsSecret("password: hunter2"), true);
  assert.equal(containsSecret("we use camelCase for variables"), false);
});

test("assertMemoryAllowed throws on secret or oversized content", () => {
  assert.throws(() => assertMemoryAllowed("api_key = 1234567890abcdef"));
  assert.throws(() => assertMemoryAllowed("x".repeat(5000)));
  assert.doesNotThrow(() =>
    assertMemoryAllowed("The project uses pnpm workspaces"),
  );
});

test("filterExpired drops expired entries", () => {
  const now = new Date("2026-01-01");
  const memories = [
    {
      id: "a",
      category: "project-convention" as const,
      content: "live",
      expiresAt: null,
    },
    {
      id: "b",
      category: "project-convention" as const,
      content: "old",
      expiresAt: "2025-01-01",
    },
  ];
  const live = filterExpired(memories, now);
  assert.deepEqual(
    live.map((m) => m.id),
    ["a"],
  );
});

test("rankByRelevance prefers matching memories", () => {
  const memories = [
    {
      id: "a",
      category: "project-convention" as const,
      content: "use pytest to run tests",
    },
    {
      id: "b",
      category: "project-convention" as const,
      content: "prefers yarn",
    },
  ];
  const ranked = rankByRelevance(memories, "how do we run tests", 5);
  assert.equal(ranked[0]?.id, "a");
  assert.ok(!ranked.some((m) => m.id === "b"));
});

test("formatMemoryContext renders category-labelled lines", () => {
  const context = formatMemoryContext([
    {
      id: "a",
      category: "user-preference" as const,
      content: "tabs over spaces",
    },
  ]);
  assert.ok(context.includes("[user-preference] tabs over spaces"));
  assert.equal(formatMemoryContext([]), "");
});
