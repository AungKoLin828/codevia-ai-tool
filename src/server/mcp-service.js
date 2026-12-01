import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { callMCPTool, discoverMCPTools, validateMcpEndpoint } from "../../packages/mcp-engine/index.js";
import { evaluateJobPermission } from "../../packages/tool-engine/index.js";
import { validateSkillPayload, validateSkillSchema, } from "../../packages/skills-engine/index.js";
import { prisma } from "./db.js";
function isPrivateAddress(address) {
    const lowered = address.toLowerCase().split("%")[0];
    if (lowered.includes(":")) {
        return (lowered === "::" ||
            lowered === "::1" ||
            lowered.startsWith("fc") ||
            lowered.startsWith("fd") ||
            /^fe[89ab]/.test(lowered) ||
            lowered.startsWith("::ffff:"));
    }
    const parts = lowered.split(".").map(Number);
    if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
        return true;
    }
    const [a, b] = parts;
    return (a === 0 || a === 10 || a === 127 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && (b === 0 || b === 168)) ||
        (a === 198 && (b === 18 || b === 19)) ||
        a >= 224);
}
async function assertPublicEndpoint(endpoint) {
    const normalized = validateMcpEndpoint(endpoint);
    const hostname = new URL(normalized).hostname;
    if (isIP(hostname))
        throw new Error("MCP endpoint must use a public DNS hostname");
    let addresses;
    try {
        addresses = await lookup(hostname, { all: true, verbatim: true });
    }
    catch {
        throw new Error("MCP endpoint hostname could not be resolved");
    }
    if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
        throw new Error("MCP endpoint hostname must resolve only to public IP addresses");
    }
    return normalized;
}
function actionToJobType(action) {
    if (action === "read")
        return "FILE_READ";
    if (action === "write")
        return "FILE_WRITE";
    if (action === "destructive")
        return "FILE_DELETE";
    throw new Error("MCP tool has not been classified by an administrator");
}
export async function listAuthorizedMCPTools(role) {
    return prisma.mCPTool.findMany({
        where: {
            enabled: true,
            server: { enabled: true },
            permissions: { some: { role, allowed: true } },
        },
        include: {
            server: { select: { name: true, description: true } },
            permissions: { where: { role }, select: { role: true, allowed: true, approved: true } },
        },
        orderBy: [{ server: { name: "asc" } }, { name: "asc" }],
    });
}
export async function listMCPServers() {
    return prisma.mCPServer.findMany({
        orderBy: { name: "asc" },
        include: {
            tools: {
                orderBy: { name: "asc" },
                include: { permissions: { orderBy: { role: "asc" } } },
            },
        },
    });
}
async function syncDiscoveredTools(serverId, descriptors) {
    await prisma.$transaction(async (tx) => {
        const seenNames = new Set();
        for (const descriptor of descriptors) {
            if (seenNames.has(descriptor.name)) {
                throw new Error(`MCP server returned duplicate tool name: ${descriptor.name}`);
            }
            seenNames.add(descriptor.name);
            const schema = descriptor.inputSchema ?? { type: "object" };
            const schemaProblems = validateSkillSchema(schema, `Tool ${descriptor.name} schema`);
            if (schemaProblems.length) {
                throw new Error(schemaProblems.join("; "));
            }
            const existing = await tx.mCPTool.findUnique({
                where: { serverId_name: { serverId, name: descriptor.name } },
                select: { id: true, inputSchema: true },
            });
            if (existing) {
                const schemaChanged = JSON.stringify(existing.inputSchema ?? {}) !== JSON.stringify(schema);
                await tx.mCPTool.update({
                    where: { id: existing.id },
                    data: {
                        description: descriptor.description ?? null,
                        inputSchema: schema,
                        ...(schemaChanged ? { action: "unclassified", enabled: false } : {}),
                    },
                });
            }
            else {
                await tx.mCPTool.create({
                    data: {
                        serverId,
                        name: descriptor.name,
                        description: descriptor.description ?? null,
                        action: "unclassified",
                        enabled: false,
                        inputSchema: schema,
                    },
                });
            }
        }
        if (seenNames.size) {
            await tx.mCPTool.updateMany({
                where: { serverId, name: { notIn: [...seenNames] } },
                data: { enabled: false },
            });
        }
        else {
            await tx.mCPTool.updateMany({ where: { serverId }, data: { enabled: false } });
        }
    });
    return descriptors.length;
}
export async function createMCPServer(input) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}$/.test(input.name)) {
        throw new Error("MCP server name must be 2–64 letters, numbers, dots, underscores or hyphens");
    }
    const endpoint = await assertPublicEndpoint(input.endpoint);
    const discovered = await discoverMCPTools(endpoint);
    const server = await prisma.mCPServer.upsert({
        where: { name: input.name },
        update: { endpoint, description: input.description ?? null, enabled: true },
        create: { name: input.name, endpoint, description: input.description ?? null },
    });
    await syncDiscoveredTools(server.id, discovered);
    return prisma.mCPServer.findUniqueOrThrow({
        where: { id: server.id },
        include: { tools: { orderBy: { name: "asc" } } },
    }).then((result) => ({ server: result, discoveredTools: discovered.length }));
}
export async function refreshMCPServer(serverId) {
    const server = await prisma.mCPServer.findUnique({ where: { id: serverId } });
    if (!server?.endpoint)
        throw new Error("MCP server endpoint is not configured");
    const endpoint = await assertPublicEndpoint(server.endpoint);
    const discovered = await discoverMCPTools(endpoint);
    const count = await syncDiscoveredTools(server.id, discovered);
    return { serverId: server.id, discoveredTools: count };
}
export async function setMCPServerEnabled(serverId, enabled) {
    return prisma.mCPServer.update({
        where: { id: serverId },
        data: { enabled },
    });
}
export async function updateMCPToolPolicy(input) {
    if (!["read", "write", "destructive"].includes(input.action)) {
        throw new Error("MCP tool action must be read, write, or destructive");
    }
    if (input.permissions.length > 2 || new Set(input.permissions.map(({ role }) => role)).size !== input.permissions.length) {
        throw new Error("MCP tool permissions must include each role at most once");
    }
    if (input.permissions.some(({ allowed, approved }) => approved && !allowed)) {
        throw new Error("A denied MCP role cannot be pre-approved");
    }
    await prisma.$transaction(async (tx) => {
        await tx.mCPTool.update({
            where: { id: input.toolId },
            data: { action: input.action, enabled: input.enabled },
        });
        await tx.mCPPermission.deleteMany({ where: { toolId: input.toolId } });
        if (input.permissions.length) {
            await tx.mCPPermission.createMany({
                data: input.permissions.map((permission) => ({
                    toolId: input.toolId,
                    ...permission,
                })),
            });
        }
    });
    return prisma.mCPTool.findUniqueOrThrow({
        where: { id: input.toolId },
        include: { server: { select: { name: true } }, permissions: true },
    });
}
export async function executeRemoteMCPTool(input) {
    const configured = await prisma.mCPTool.findFirst({
        where: {
            name: input.tool,
            enabled: true,
            server: { name: input.server, enabled: true },
        },
        include: {
            server: true,
            permissions: { where: { role: input.role }, take: 1 },
        },
    });
    if (!configured?.server.endpoint)
        throw new Error("Enabled MCP tool not found");
    const permission = configured.permissions[0];
    if (!permission?.allowed)
        throw new Error("MCP tool is not authorized for this role");
    if (!configured.inputSchema || !isRecord(configured.inputSchema)) {
        throw new Error("MCP tool input schema is missing");
    }
    const inputProblems = validateSkillPayload(configured.inputSchema, input.args, "arguments");
    if (inputProblems.length)
        throw new Error(inputProblems.join("; "));
    const action = actionToJobType(configured.action);
    const decision = evaluateJobPermission(action, {
        approved: input.approved && permission.approved,
    });
    if (!decision.allowed)
        throw new Error(decision.reason);
    const endpoint = await assertPublicEndpoint(configured.server.endpoint);
    const log = await prisma.mCPExecutionLog.create({
        data: {
            serverId: configured.serverId,
            toolId: configured.id,
            userId: input.userId,
            approved: input.approved,
            status: "RUNNING",
            input: { keys: Object.keys(input.args) },
        },
    });
    try {
        const result = await callMCPTool(endpoint, configured.name, input.args);
        if (result.isError)
            throw new Error("MCP tool reported an execution error");
        const output = result.structuredContent ?? result.content;
        const auditMetadata = {
            executionId: log.id,
            action: configured.action,
            approved: input.approved,
            contentBlocks: result.content.length,
        };
        await prisma.$transaction([
            prisma.mCPExecutionLog.update({
                where: { id: log.id },
                data: {
                    status: "SUCCEEDED",
                    output: { contentBlocks: result.content.length, structured: result.structuredContent !== undefined },
                    finishedAt: new Date(),
                },
            }),
            prisma.auditLog.create({
                data: {
                    userId: input.userId,
                    action: "mcp.tool.execute",
                    entityType: "MCPTool",
                    entityId: configured.id,
                    metadata: auditMetadata,
                },
            }),
        ]);
        return { id: log.id, server: input.server, tool: configured.name, output };
    }
    catch (cause) {
        const message = cause instanceof Error ? cause.message.slice(0, 1000) : "MCP tool execution failed";
        await prisma.$transaction([
            prisma.mCPExecutionLog.update({
                where: { id: log.id },
                data: { status: "FAILED", error: message, finishedAt: new Date() },
            }),
            prisma.auditLog.create({
                data: {
                    userId: input.userId,
                    action: "mcp.tool.execute.failed",
                    entityType: "MCPTool",
                    entityId: configured.id,
                    metadata: { executionId: log.id, action: configured.action },
                },
            }),
        ]);
        throw cause;
    }
}
function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
