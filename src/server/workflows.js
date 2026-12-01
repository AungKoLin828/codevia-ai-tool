/**
 * Server-side workflow runs: validate a definition, persist an audited
 * run row, and walk the bounded step state. AI steps are executed
 * through the shared chat service; analysis/validation steps stay
 * local; approval steps pause the run until resumed.
 */
import { prisma } from "./db.js";
import { validateWorkflowDefinition, initialRunState, workflowTemplate, } from "../../packages/workflow-engine/index.js";
import { chatWithAssistant } from "./projects.js";
import { resolveDefaultProvider } from "./ai.js";
import { isAIProvider } from "./router-helpers.js";
import { analyzeStoredProject } from "./project-analysis.js";
import { owner } from "./project-access.js";
import { validateSkillPayload, validateSkillSchema, } from "../../packages/skills-engine/index.js";
export class WorkflowInputError extends Error {
}
const MAX_STEP_OUTPUT_CHARS = 8000;
/** Merge a stored run row into a typed run state. */
function stateFrom(row) {
    if (!row.state || typeof row.state !== "object" || Array.isArray(row.state)) {
        throw new WorkflowInputError("Stored workflow state is invalid");
    }
    return row.state;
}
function parseStepOutput(value) {
    try {
        return JSON.parse(value);
    }
    catch {
        return value;
    }
}
function evaluateCondition(step, state) {
    const condition = step.condition;
    if (!condition)
        throw new WorkflowInputError(`Condition step ${step.id} has no condition`);
    const source = state.steps.find((item) => item.stepId === condition.stepId);
    if (!source || source.status !== "success")
        return false;
    const output = source.output ?? "";
    switch (condition.operator) {
        case "exists":
            return true;
        case "notEmpty":
            return output.trim().length > 0;
        case "equals":
            return output.trim() === condition.value;
        case "contains":
            return output.includes(condition.value ?? "");
        default:
            throw new WorkflowInputError(`Condition step ${step.id} uses an unsupported operator`);
    }
}
/** Validate and normalize a client-supplied workflow definition. */
export function normalizeDefinition(input, templateId) {
    if (templateId) {
        const template = workflowTemplate(templateId);
        if (!template)
            throw new WorkflowInputError("Unknown workflow template");
        return template;
    }
    const definition = input;
    if (!definition || typeof definition !== "object") {
        throw new WorkflowInputError("A workflow definition is required");
    }
    const problems = validateWorkflowDefinition(definition);
    if (!Array.isArray(definition.steps)) {
        throw new WorkflowInputError(`Invalid workflow: ${problems.join("; ")}`);
    }
    for (const step of definition.steps) {
        if (step.validation) {
            problems.push(...validateSkillSchema(step.validation.schema, `Step ${step.id} validation schema`));
        }
    }
    if (problems.length) {
        throw new WorkflowInputError(`Invalid workflow: ${problems.join("; ")}`);
    }
    return definition;
}
/** Start (or resume) a run: execute the next actionable step. */
export async function runWorkflow(userId, input) {
    const runId = typeof input.runId === "string" ? input.runId : null;
    let definition;
    let state;
    let rowId;
    let approvedStepId;
    const projectId = typeof input.projectId === "string" && input.projectId
        ? input.projectId
        : undefined;
    const requestedTemplate = typeof input.templateId === "string" ? input.templateId : undefined;
    if (runId) {
        const row = await prisma.workflowRun.findUnique({ where: { id: runId } });
        if (!row || row.userId !== userId)
            throw new WorkflowInputError("Workflow run not found");
        if (row.status === "success" || row.status === "failed") {
            throw new WorkflowInputError("A completed workflow run cannot be resumed");
        }
        state = stateFrom(row);
        definition = state.definitionSnapshot
            ? normalizeDefinition(state.definitionSnapshot)
            : normalizeDefinition(undefined, requestedTemplate);
        if (definition.id !== row.workflowId) {
            throw new WorkflowInputError("Run does not match the supplied workflow");
        }
        if (requestedTemplate && definition.id !== requestedTemplate) {
            throw new WorkflowInputError("Run does not match the supplied workflow template");
        }
        rowId = row.id;
        if (input.approved === true) {
            const approval = state.steps.find((step) => step.status === "awaiting-approval");
            if (approval) {
                approval.status = "success";
                approval.output = "Approved by user";
                approvedStepId = approval.stepId;
            }
        }
    }
    else {
        if (projectId) {
            await owner(projectId, userId);
        }
        definition = normalizeDefinition(input.workflow, requestedTemplate);
        state = initialRunState(definition);
        state.definitionSnapshot = definition;
        state.status = "running";
        const created = await prisma.$transaction(async (tx) => {
            const run = await tx.workflowRun.create({
                data: {
                    userId,
                    projectId: projectId ?? null,
                    workflowId: definition.id,
                    status: "running",
                    state: state,
                },
            });
            await tx.auditLog.create({
                data: {
                    userId,
                    action: "workflow.run.start",
                    entityType: "WorkflowRun",
                    entityId: run.id,
                    metadata: { workflowId: definition.id, projectId: projectId ?? null },
                },
            });
            return run;
        });
        rowId = created.id;
    }
    const storedRun = await prisma.workflowRun.findUnique({
        where: { id: rowId },
        select: { projectId: true },
    });
    const activeProjectId = storedRun?.projectId ?? projectId;
    if (activeProjectId && input.projectId && activeProjectId !== input.projectId) {
        throw new WorkflowInputError("Workflow project cannot be changed while resuming");
    }
    const persistState = async () => {
        await prisma.workflowRun.update({
            where: { id: rowId },
            data: {
                status: state.status,
                state: state,
                error: state.steps.find((step) => step.status === "failed")?.error ?? null,
            },
        });
    };
    state.status = "running";
    for (const stepDefinition of definition.steps) {
        const step = state.steps.find((item) => item.stepId === stepDefinition.id);
        if (!step || ["success", "skipped", "failed"].includes(step.status))
            continue;
        if (step.status === "awaiting-approval") {
            state.status = "awaiting-approval";
            break;
        }
        if (stepDefinition.requiresApproval && stepDefinition.id !== approvedStepId) {
            step.status = "awaiting-approval";
            state.status = "awaiting-approval";
            break;
        }
        if (stepDefinition.condition && !evaluateCondition(stepDefinition, state)) {
            step.status = "skipped";
            step.output = "Condition was not satisfied";
            await persistState();
            continue;
        }
        let completed = false;
        while (step.attempts <= stepDefinition.maxRetries) {
            step.attempts += 1;
            step.status = "running";
            await persistState();
            try {
                if (stepDefinition.kind === "ai") {
                    const provider = await resolveDefaultProvider(undefined);
                    if (!isAIProvider(provider))
                        throw new Error("No approved AI provider configured");
                    const priorContext = state.steps
                        .filter((prior) => prior.stepId !== step.stepId && prior.status === "success")
                        .map((prior) => `${prior.stepId} output:\n${prior.output ?? ""}`)
                        .join("\n\n")
                        .slice(0, 12000);
                    const answer = await chatWithAssistant(userId, [{
                            role: "user",
                            content: [
                                stepDefinition.input ?? stepDefinition.title,
                                priorContext ? `Prior workflow results:\n${priorContext}` : "",
                            ].filter(Boolean).join("\n\n").slice(0, 4000),
                        }], provider);
                    step.output = answer.answer.slice(0, MAX_STEP_OUTPUT_CHARS);
                }
                else if (stepDefinition.kind === "analysis") {
                    if (!activeProjectId) {
                        throw new WorkflowInputError("Analysis steps require an owned projectId");
                    }
                    const summary = await analyzeStoredProject(activeProjectId, userId);
                    step.output = JSON.stringify(summary).slice(0, MAX_STEP_OUTPUT_CHARS);
                }
                else if (stepDefinition.kind === "condition") {
                    step.output = JSON.stringify(evaluateCondition(stepDefinition, state));
                }
                else if (stepDefinition.kind === "validation") {
                    if (!stepDefinition.validation) {
                        throw new WorkflowInputError(`Validation step ${stepDefinition.id} needs a source step and schema`);
                    }
                    const source = state.steps.find((item) => item.stepId === stepDefinition.validation?.stepId);
                    if (!source || source.status !== "success") {
                        throw new Error(`Validation source ${stepDefinition.validation.stepId} did not succeed`);
                    }
                    const problems = validateSkillPayload(stepDefinition.validation.schema, parseStepOutput(source.output ?? ""), `step ${source.stepId}`);
                    if (problems.length)
                        throw new Error(problems.join("; "));
                    step.output = `Validated output from ${source.stepId}`;
                }
                else {
                    if (stepDefinition.requiresApproval) {
                        throw new Error("Approval step was not approved");
                    }
                    step.output = "Approved";
                }
                step.status = "success";
                step.error = undefined;
                completed = true;
            }
            catch (cause) {
                step.error = cause instanceof Error ? cause.message.slice(0, 1000) : "Workflow step failed";
                if (step.attempts > stepDefinition.maxRetries) {
                    step.status = "failed";
                    state.status = "failed";
                }
                else {
                    step.status = "pending";
                }
            }
            await persistState();
            if (completed || step.status === "failed")
                break;
        }
        if (!completed)
            break;
    }
    const finished = !state.steps.some((s) => s.status === "pending" ||
        s.status === "running" ||
        s.status === "awaiting-approval");
    if (finished && state.status === "running")
        state.status = "success";
    await prisma.$transaction([
        prisma.workflowRun.update({
            where: { id: rowId },
            data: {
                status: state.status,
                state: state,
                finishedAt: finished || state.status === "failed" ? new Date() : null,
                error: state.steps.find((step) => step.status === "failed")?.error ?? null,
            },
        }),
        prisma.auditLog.create({
            data: {
                userId,
                action: "workflow.run.advance",
                entityType: "WorkflowRun",
                entityId: rowId,
                metadata: { status: state.status, completedSteps: state.steps.filter((step) => step.status === "success").length },
            },
        }),
    ]);
    return { runId: rowId, state, status: state.status };
}
/** List a user's recent workflow runs (audit history). */
export async function listWorkflowRuns(userId, projectId) {
    return prisma.workflowRun.findMany({
        where: { userId, ...(projectId ? { projectId } : {}) },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
            id: true,
            workflowId: true,
            projectId: true,
            status: true,
            error: true,
            createdAt: true,
            finishedAt: true,
        },
    });
}
