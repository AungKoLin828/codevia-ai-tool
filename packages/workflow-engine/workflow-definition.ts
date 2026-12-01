/**
 * Workflow engine: bounded, validated multi-step definitions. Steps are
 * declarative; execution happens server-side with timeouts, retries and
 * an approval gate for sensitive steps.
 */

export type WorkflowStepKind =
  | "ai" // call the AI core with a bounded prompt
  | "analysis" // run project/code analysis through adapters
  | "condition" // evaluate a simple expression over prior step output
  | "approval" // pause for human approval
  | "validation"; // validate output shape/content

export type WorkflowStep = {
  id: string;
  kind: WorkflowStepKind;
  /** Human-readable description used in logs and the UI. */
  title: string;
  /** Task prompt for ai steps; condition expression for condition steps. */
  input?: string;
  /** Maximum seconds this step may run. */
  timeoutSeconds: number;
  /** Bounded retry count on transient failures. */
  maxRetries: number;
  /** Sensitive steps pause the workflow until a user approves. */
  requiresApproval: boolean;
  condition?: {
    stepId: string;
    operator: "exists" | "notEmpty" | "equals" | "contains";
    value?: string;
  };
  validation?: {
    stepId: string;
    schema: Record<string, unknown>;
  };
};

export type WorkflowDefinition = {
  id: string;
  name: string;
  description: string;
  steps: WorkflowStep[];
};

export type WorkflowStepState = {
  stepId: string;
  status: "pending" | "running" | "success" | "failed" | "skipped" | "awaiting-approval";
  output?: string;
  error?: string;
  attempts: number;
};

export type WorkflowRunState = {
  definitionId: string;
  definitionSnapshot?: WorkflowDefinition;
  status: "queued" | "running" | "awaiting-approval" | "success" | "failed";
  steps: WorkflowStepState[];
  startedAt: string;
};

/** Validate a definition before it can be registered or run. */
export function validateWorkflowDefinition(
  definition: WorkflowDefinition,
): string[] {
  const problems: string[] = [];
  if (!definition || typeof definition !== "object") {
    return ["A workflow definition is required"];
  }
  if (typeof definition.id !== "string" || !definition.id.trim()) problems.push("Workflow id is required");
  if (typeof definition.name !== "string" || !definition.name.trim()) problems.push("Workflow name is required");
  if (!Array.isArray(definition.steps) || !definition.steps.length) {
    problems.push("A workflow needs at least one step");
  }
  if (!Array.isArray(definition.steps)) return problems;
  if (definition.steps.length > 20) {
    problems.push("A workflow may have at most 20 steps");
  }
  const ids = new Set<string>();
  for (const step of definition.steps.slice(0, 20)) {
    if (!step || typeof step !== "object") {
      problems.push("Every workflow step must be an object");
      continue;
    }
    const previousIds = new Set(ids);
    if (typeof step.id !== "string" || !step.id.trim()) problems.push("Every step needs an id");
    else if (ids.has(step.id)) problems.push(`Duplicate step id: ${step.id}`);
    else ids.add(step.id);
    if (!["ai", "analysis", "condition", "approval", "validation"].includes(step.kind)) {
      problems.push(`Step ${step.id}: unsupported step kind`);
    }
    if (typeof step.title !== "string" || !step.title.trim() || step.title.length > 200) {
      problems.push(`Step ${step.id}: title must contain 1 to 200 characters`);
    }
    if (typeof step.requiresApproval !== "boolean") {
      problems.push(`Step ${step.id}: requiresApproval must be a boolean`);
    }
    if (!Number.isInteger(step.timeoutSeconds) || step.timeoutSeconds <= 0 || step.timeoutSeconds > 600) {
      problems.push(`Step ${step.id}: timeoutSeconds must be between 1 and 600`);
    }
    if (!Number.isInteger(step.maxRetries) || step.maxRetries < 0 || step.maxRetries > 3) {
      problems.push(`Step ${step.id}: maxRetries must be between 0 and 3`);
    }
    if (step.input !== undefined && (typeof step.input !== "string" || step.input.length > 4000)) {
      problems.push(`Step ${step.id}: input must be a string of 4,000 characters or fewer`);
    }
    if (step.condition) {
      if (!previousIds.has(step.condition.stepId)) {
        problems.push(`Step ${step.id}: condition must reference a previous step`);
      }
      if (!["exists", "notEmpty", "equals", "contains"].includes(step.condition.operator)) {
        problems.push(`Step ${step.id}: invalid condition operator`);
      }
      if (
        ["equals", "contains"].includes(step.condition.operator) &&
        (typeof step.condition.value !== "string" || step.condition.value.length > 1000)
      ) {
        problems.push(`Step ${step.id}: condition value is required and limited to 1,000 characters`);
      }
    }
    if (step.kind === "condition" && !step.condition) {
      problems.push(`Step ${step.id}: condition steps require a condition expression`);
    }
    if (step.validation) {
      if (!previousIds.has(step.validation.stepId)) {
        problems.push(`Step ${step.id}: validation must reference a previous step`);
      }
      if (!step.validation.schema || typeof step.validation.schema !== "object") {
        problems.push(`Step ${step.id}: validation schema must be an object`);
      }
    }
    if (step.kind === "validation" && !step.validation) {
      problems.push(`Step ${step.id}: validation steps require a source step and schema`);
    }
  }
  return problems;
}

/** Initialize the run state for a definition. */
export function initialRunState(definition: WorkflowDefinition): WorkflowRunState {
  return {
    definitionId: definition.id,
    definitionSnapshot: definition,
    status: "queued",
    steps: definition.steps.map((step) => ({
      stepId: step.id,
      status: "pending",
      attempts: 0,
    })),
    startedAt: new Date().toISOString(),
  };
}

/** The id of the next actionable step, or null when the run is finished. */
export function nextPendingStep(
  state: WorkflowRunState,
): WorkflowStepState | null {
  return (
    state.steps.find(
      (step) => step.status === "pending" || step.status === "awaiting-approval",
    ) ?? null
  );
}
