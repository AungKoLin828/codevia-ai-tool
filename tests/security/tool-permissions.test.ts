import assert from "node:assert/strict";
import test from "node:test";
import {
  actionForJobType,
  classifyTerminalCommand,
  evaluateJobPermission,
} from "../../packages/tool-engine/index.js";

test("read-only job types never require approval", () => {
  for (const jobType of ["FILE_READ", "GIT_STATUS", "GIT_DIFF", "WATCH"]) {
    const decision = evaluateJobPermission(jobType);
    assert.equal(decision.action, "read", jobType);
    assert.equal(decision.requiresApproval, false, jobType);
  }
});

test("destructive job types always require approval", () => {
  for (const jobType of ["FILE_DELETE", "GIT_PUSH"]) {
    const decision = evaluateJobPermission(jobType);
    assert.equal(decision.requiresApproval, true, jobType);
  }
});

test("terminal commands with destructive prefixes require approval", () => {
  for (const command of [
    "rm -rf build",
    "git push --force origin main",
    "git reset --hard HEAD~1",
    "docker rm mycontainer",
  ]) {
    const decision = classifyTerminalCommand(command);
    assert.equal(decision.action, "destructive", command);
    assert.equal(decision.requiresApproval, true, command);
  }
});

test("ordinary build commands do not require approval", () => {
  const decision = classifyTerminalCommand("npm run build");
  assert.equal(decision.action, "write");
  assert.equal(decision.requiresApproval, false);
});

test("TERMINAL jobs inherit the command's classification", () => {
  const safe = evaluateJobPermission("TERMINAL", { command: "mvn test" });
  assert.equal(safe.requiresApproval, false);
  const dangerous = evaluateJobPermission("TERMINAL", {
    command: "git clean -fd",
  });
  assert.equal(dangerous.requiresApproval, true);
});
