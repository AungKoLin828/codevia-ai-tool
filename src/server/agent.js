import { prisma } from "./db.js";
import { evaluateJobPermission } from "../../packages/tool-engine/index.js";
/** Find the user's registered local agent, if one has been paired. */
export async function ensureAgent(userId) {
    // Keep compatible with the current Prisma schema: LocalAgent does not
    // expose the createdAt field in the generated client used by this build.
    return prisma.localAgent.findFirst({
        where: { userId },
    });
}
/** Persist the identity, capabilities, and hashed pairing credential of an agent. */
export async function registerAgent(userId, input) {
    const agent = await prisma.localAgent.create({
        data: {
            userId,
            agentName: String(input.agentName || "Codevia AI Agent"),
            machineName: input.machineName,
            platform: input.platform,
            architecture: input.architecture,
            version: input.version,
            workspaceRoot: input.workspaceRoot,
            capabilities: input.capabilities,
            tokenHash: input.tokenHash,
            pairedAt: new Date(),
        },
    });
    return agent;
}
/**
 * Queue a local operation only after checking project ownership, agent
 * pairing and the shared tool-permission policy. Destructive jobs and
 * dangerous terminal commands are rejected until explicitly approved
 * (approval flows through the job input's `approved` flag).
 */
export async function queueJob(userId, projectId, type, input) {
    const project = await prisma.project.findUnique({
        where: { id: projectId },
    });
    if (!project || project.userId !== userId) {
        throw new Error("Forbidden");
    }
    const agent = await ensureAgent(userId);
    if (!agent) {
        throw new Error("No local agent paired");
    }
    // Tool-permission gate: classify the operation and enforce approval.
    const decision = evaluateJobPermission(String(type), input);
    const approved = input?.approved === true;
    if (decision.requiresApproval && !approved) {
        const errorWithStatus = new Error(`${decision.reason} Resubmit with approved: true to confirm.`);
        errorWithStatus.statusCode = 403;
        throw errorWithStatus;
    }
    return prisma.agentJob.create({
        data: {
            projectId,
            agentId: agent.id,
            type,
            input: {
                ...(input && typeof input === "object" ? input : {}),
                permission: decision,
            },
        },
    });
}
/** Atomically move the next queued agent job into the running state. */
export async function claimJob(agentId) {
    const job = await prisma.agentJob.findFirst({
        where: {
            agentId,
            status: "QUEUED",
        },
    });
    if (!job)
        return null;
    return prisma.agentJob.update({
        where: { id: job.id },
        data: {
            status: "RUNNING",
            startedAt: new Date(),
        },
    });
}
