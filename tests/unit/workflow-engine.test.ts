import assert from "node:assert/strict";
import test from "node:test";
import {
  validateWorkflowDefinition,
  initialRunState,
  nextPendingStep,
  WORKFLOW_TEMPLATES,
  workflowTemplate,
} from "../../packages/workflow-engine/index.js";

test("built-in templates validate cleanly", () => {
  for (const template of WORKFLOW_TEMPLATES) {
    assert.deepEqual(validateWorkflowDefinition(template), [], template.id);
  }
});

test("validation rejects broken definitions", () => {
  const problems = validateWorkflowDefinition({
    id: "",
    name: "",
    description: "",
    steps: [
      { id: "a", kind: "ai", title: "a", timeoutSeconds: 0, maxRetries: 9, requiresApproval: false },
      { id: "a", kind: "ai", title: "a", timeoutSeconds: 30, maxRetries: 0, requiresApproval: false },
    ],
  });
  assert.ok(problems.some((p) => p.includes("id is required")));
  assert.ok(problems.some((p) => p.includes("timeoutSeconds")));
  assert.ok(problems.some((p) => p.includes("maxRetries")));
  assert.ok(problems.some((p) => p.includes("Duplicate step id")));
});

test("run state starts queued and walks steps in order", () => {
  const template = workflowTemplate("bug-fixing");
  assert.ok(template);
  const state = initialRunState(template);
  assert.equal(state.status, "queued");
  assert.equal(state.steps.length, template.steps.length);
  assert.equal(nextPendingStep(state)?.stepId, template.steps[0].id);

  state.steps[0].status = "success";
  assert.equal(nextPendingStep(state)?.stepId, template.steps[1].id);
});

test("workflowTemplate resolves known ids only", () => {
  assert.ok(workflowTemplate("code-review"));
  assert.ok(!workflowTemplate("does-not-exist"));
});

test("workflow conditions and validation steps must use bounded prior-step references", () => {
  const problems = validateWorkflowDefinition({
    id: "conditional",
    name: "Conditional",
    description: "Test safe step references",
    steps: [
      {
        id: "check",
        kind: "condition",
        title: "Check source",
        timeoutSeconds: 10,
        maxRetries: 0,
        requiresApproval: false,
        condition: { stepId: "later", operator: "equals", value: "true" },
      },
      {
        id: "later",
        kind: "ai",
        title: "Later step",
        timeoutSeconds: 10,
        maxRetries: 0,
        requiresApproval: false,
      },
    ],
  });
  assert.ok(problems.some((problem) => problem.includes("previous step")));
});
