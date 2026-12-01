import { runDatabaseKeepalive } from "../../src/server/db-keepalive.js";
import { prisma } from "../../src/server/db.js";
export default async (request) => {
    const startedAt = Date.now();
    const scheduledEvent = await request.json().catch(() => undefined);
    const nextRun = scheduledEvent &&
        typeof scheduledEvent === "object" &&
        "next_run" in scheduledEvent &&
        typeof scheduledEvent.next_run === "string"
        ? scheduledEvent.next_run
        : undefined;
    console.info("Scheduled database keepalive started.", {
        nextRun: nextRun ?? null,
    });
    let attempts = 0;
    try {
        const { attempts: successfulAttempts } = await runDatabaseKeepalive(() => {
            attempts += 1;
            return prisma.$queryRaw `SELECT 1`;
        });
        const durationMs = Date.now() - startedAt;
        console.info("Scheduled database keepalive succeeded.", {
            attempts: successfulAttempts,
            durationMs,
            nextRun: nextRun ?? null,
        });
        return Response.json({
            success: true,
            attempts: successfulAttempts,
            durationMs,
        });
    }
    catch (error) {
        console.error("Scheduled database keepalive failed.", {
            attempts,
            durationMs: Date.now() - startedAt,
            nextRun: nextRun ?? null,
        });
        throw error;
    }
};
export const config = {
    schedule: "@daily",
};
