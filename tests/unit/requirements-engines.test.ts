import assert from "node:assert/strict";
import test from "node:test";
import {
  executeSkill,
  listSkills,
  registerSkill,
  validateSkillPayload,
} from "../../packages/skills-engine/index.js";
import {
  executeAgentRun,
  listAgentRoles,
} from "../../packages/agent-engine/index.js";
import {
  crossLanguageSearch,
  migrationPlan,
  semanticCrossLanguageSearch,
} from "../../packages/code-intelligence/index.js";

test("skills are registered, listed and executable", () => {
  assert.ok(listSkills().some((skill) => skill.id === "code-review"));
  const custom = {
    id: "test-skill",
    name: "Test Skill",
    description: "Test",
    category: "universal" as const,
    instructions: "Run a focused test.",
    inputSchema: { type: "object" },
    outputSchema: { type: "object" },
    permissions: [],
    version: 1,
    enabled: true,
  };
  registerSkill(custom);
  const result = executeSkill({ skillId: "test-skill", input: { target: "api" } });
  assert.equal(result.skillId, "test-skill");
  assert.ok(result.prompt.includes("api"));
});

test("skills validate input/output schemas and expose language/framework catalogs", () => {
  const skills = listSkills();
  assert.ok(skills.some((skill) => skill.id === "language-typescript"));
  assert.ok(skills.some((skill) => skill.id === "framework-react"));
  const schema = {
    type: "object",
    properties: { task: { type: "string", minLength: 1 } },
    required: ["task"],
    additionalProperties: false,
  };
  assert.deepEqual(validateSkillPayload(schema, { task: "review" }), []);
  assert.ok(validateSkillPayload(schema, { task: "", extra: true }).length >= 2);
  assert.throws(
    () => executeSkill({ skillId: "language-typescript", input: { task: "review", unexpected: true } }),
    /not allowed/,
  );
  const restricted = {
    ...skills[0],
    id: "restricted-test-skill",
    permissions: ["destructive.write"],
  };
  registerSkill(restricted);
  assert.throws(
    () => executeSkill({ skillId: restricted.id, input: { code: "x" } }),
    /Administrator approval required/,
  );
});

test("agent roles cover all required shared roles", () => {
  const roles = listAgentRoles();
  for (const role of ["planner", "debugger", "reviewer", "tester"]) {
    assert.ok(roles.includes(role as typeof roles[number]));
  }
  const run = executeAgentRun({ role: "reviewer", task: "Review the authentication change" });
  assert.equal(run.status, "completed");
  assert.ok(run.prompt.includes("authentication"));
});

test("cross-language search and migration planning cover mixed projects", () => {
  const matches = crossLanguageSearch([
    { path: "src/a.ts", content: "const auth = true;", language: "typescript" },
    { path: "src/B.java", content: "boolean auth = true;", language: "java" },
  ], "auth");
  assert.equal(matches.length, 2);
  const plan = migrationPlan("java", "typescript", "spring-boot");
  assert.ok(plan.steps.length >= 4);
  assert.ok(plan.verification.length >= 2);
});

test("semantic search returns extracted definitions and cross-file references", () => {
  const results = semanticCrossLanguageSearch([
    { path: "src/auth.js", content: "function authenticate(user) { return user; }" },
    { path: "src/handler.ts", content: "const session = authenticate(currentUser);" },
  ], "authenticate");
  assert.ok(results.some((result) => result.relation === "definition"));
  assert.ok(results.some((result) => result.relation === "reference" && result.path === "src/handler.ts"));
});
