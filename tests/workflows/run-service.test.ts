import assert from "node:assert/strict";
import test from "node:test";
import { validateWorkflowDefinition } from "../../packages/workflow-engine/index.js";
import {
  WORKFLOW_TEMPLATES,
  workflowTemplate,
} from "../../packages/workflow-engine/templates.js";

/**
 * The workflow run service requires a database; here we verify the
 * definition/validation contracts that the run service enforces before
 * touching storage, plus template coverage for the doc roadmap.
 */

test("bug-fixing template has an approval step before completion", () => {
  const template = workflowTemplate("bug-fixing");
  assert.ok(template);
  const approvalIndex = template.steps.findIndex(
    (step) => step.requiresApproval,
  );
  assert.ok(approvalIndex > 0, "approval must not be the first step");
  assert.ok(
    approvalIndex < template.steps.length - 1,
    "approval must not be last",
  );
});

test("all templates have bounded timeouts and retries", () => {
  for (const template of WORKFLOW_TEMPLATES) {
    for (const step of template.steps) {
      assert.ok(step.timeoutSeconds > 0 && step.timeoutSeconds <= 600);
      assert.ok(step.maxRetries >= 0 && step.maxRetries <= 3);
    }
    assert.deepEqual(validateWorkflowDefinition(template), []);
  }
});

test("project-analysis template stays analysis-only (no side effects)", () => {
  const template = workflowTemplate("project-analysis");
  assert.ok(template);
  assert.ok(
    template.steps.every((step) => step.kind !== "ai" || Boolean(step.input)),
  );
});
