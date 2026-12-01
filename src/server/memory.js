/**
 * Server-side memory service. All reads/writes go through the memory
 * engine policy so secrets are never persisted and results are
 * filtered/ranked consistently for both web and extension clients.
 */
import { prisma } from "./db.js";
import { assertMemoryAllowed, filterExpired, rankByRelevance, } from "../../packages/memory-engine/index.js";
const CATEGORIES = new Set([
    "user-preference",
    "project-convention",
    "conversation-context",
    "task-progress",
]);
function isCategory(value) {
    return typeof value === "string" && CATEGORIES.has(value);
}
export class MemoryInputError extends Error {
}
/** Store a memory for a user, optionally scoped to a project. */
export async function createMemory(userId, input) {
    if (!isCategory(input.category)) {
        throw new MemoryInputError("Category must be user-preference, project-convention, conversation-context or task-progress");
    }
    if (typeof input.content !== "string") {
        throw new MemoryInputError("Memory content is required");
    }
    try {
        assertMemoryAllowed(input.content);
    }
    catch (cause) {
        throw new MemoryInputError(cause instanceof Error ? cause.message : "Memory content rejected");
    }
    const projectId = typeof input.projectId === "string" && input.projectId ? input.projectId : null;
    const saved = await prisma.projectMemory.create({
        data: {
            userId,
            projectId,
            category: input.category,
            content: input.content.trim(),
        },
    });
    return {
        id: saved.id,
        category: saved.category,
        content: saved.content,
        projectId: saved.projectId,
        userId: saved.userId,
        createdAt: saved.createdAt,
        expiresAt: saved.expiresAt,
    };
}
/** Search memories for a user, ranked by relevance to the query. */
export async function searchMemories(userId, query, options = {}) {
    const records = await prisma.projectMemory.findMany({
        where: {
            userId,
            ...(options.projectId ? { projectId: options.projectId } : {}),
            ...(options.category ? { category: options.category } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
    });
    const mapped = records.map((record) => ({
        id: record.id,
        category: record.category,
        content: record.content,
        projectId: record.projectId,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
    }));
    const live = filterExpired(mapped);
    return rankByRelevance(live, query, options.limit ?? 8);
}
/** Delete one memory, ensuring the owner matches. */
export async function deleteMemory(userId, memoryId) {
    const result = await prisma.projectMemory.deleteMany({
        where: { id: memoryId, userId },
    });
    if (result.count === 0) {
        throw new MemoryInputError("Memory not found");
    }
}
