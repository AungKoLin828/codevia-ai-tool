/**
 * Tool permission engine (Phase 5, shared): classifies operations into
 * read/write/destructive and decides whether user approval is required
 * before execution. Used by the local agent command path so terminal
 * access stays permission-controlled and audited.
 */
/** Job types queued to the local agent, mapped to their risk class. */
const JOB_ACTIONS = {
    FILE_READ: "read",
    GIT_STATUS: "read",
    GIT_DIFF: "read",
    BUILD: "write",
    TEST: "write",
    TERMINAL: "write",
    WATCH: "read",
    SYNC: "write",
    FILE_WRITE: "write",
    FILE_RENAME: "write",
    FILE_DELETE: "destructive",
    GIT_COMMIT: "write",
    GIT_PUSH: "destructive",
    GIT_PULL: "write",
    GIT_CLONE: "write",
};
/** Terminal commands that must always require explicit approval. */
const DESTRUCTIVE_COMMAND_PREFIXES = [
    "rm",
    "rmdir",
    "del",
    "rd",
    "git push --force",
    "git reset --hard",
    "git clean",
    "drop ",
    "truncate ",
    "docker rm",
    "docker rmi",
    "docker volume",
    "npm publish",
];
export function actionForJobType(jobType) {
    return JOB_ACTIONS[jobType] ?? "write";
}
/** Classify a terminal command string for risk before running it. */
export function classifyTerminalCommand(command) {
    const lowered = command.toLowerCase().trim();
    const destructive = DESTRUCTIVE_COMMAND_PREFIXES.some((prefix) => lowered.startsWith(prefix));
    if (destructive) {
        return {
            action: "destructive",
            requiresApproval: true,
            allowed: false,
            reason: "Destructive command requires explicit user approval before execution.",
        };
    }
    return {
        action: "write",
        requiresApproval: false,
        allowed: true,
        reason: "Bounded command execution inside the workspace.",
    };
}
/** Decide whether a queued agent job may run without approval. */
export function evaluateJobPermission(jobType, input) {
    const action = actionForJobType(jobType);
    if (action === "destructive") {
        const approved = typeof input === "object" &&
            input !== null &&
            input.approved === true;
        return {
            action,
            requiresApproval: true,
            allowed: approved,
            reason: `${jobType} mutates or removes data and requires approval.`,
        };
    }
    if (jobType === "TERMINAL" &&
        typeof input?.command === "string") {
        const decision = classifyTerminalCommand(input.command);
        if (decision.action === "destructive") {
            const approved = typeof input === "object" &&
                input !== null &&
                input.approved === true;
            return { ...decision, allowed: approved };
        }
        return decision;
    }
    return {
        action,
        requiresApproval: false,
        allowed: true,
        reason: `${jobType} is ${action === "read" ? "read-only" : "a bounded workspace write"}.`,
    };
}
