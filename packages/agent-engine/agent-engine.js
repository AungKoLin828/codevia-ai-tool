const agentInstructions = {
    planner: "Break the request into bounded implementation tasks, dependencies and acceptance checks.",
    architect: "Analyze system design, boundaries, data flow and technical risks.",
    "code-generator": "Generate complete, runnable code and minimize unrelated changes.",
    debugger: "Investigate the failure from evidence, isolate the root cause and propose a safe fix.",
    reviewer: "Review changes for correctness, security, maintainability and test gaps.",
    tester: "Create focused tests that cover success, validation and failure behavior.",
    security: "Perform a security review and report actionable findings with severity.",
    database: "Analyze database, query and migration changes for correctness and safety.",
    documentation: "Produce precise technical documentation grounded in the supplied context.",
};
const runs = [];
export function listAgentRoles() {
    return Object.keys(agentInstructions);
}
export function validateAgentRole(role) {
    return role in agentInstructions;
}
export function executeAgentRun(request) {
    if (!validateAgentRole(request.role))
        throw new Error("Unknown agent role");
    if (!request.task.trim())
        throw new Error("Agent task is required");
    const prompt = [
        agentInstructions[request.role],
        request.projectId ? `Project: ${request.projectId}` : "",
        request.context ? `Context:\n${request.context}` : "",
        `Task:\n${request.task}`,
    ].filter(Boolean).join("\n\n");
    const result = {
        id: `agent-${Date.now().toString(36)}-${runs.length + 1}`,
        role: request.role,
        status: "completed",
        prompt,
        task: request.task,
    };
    runs.push(result);
    return result;
}
export function listAgentRuns(projectId) {
    return [...runs];
}
