export type SkillCategory = "universal" | "language" | "framework";

export type SkillDefinition = {
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  language?: string;
  framework?: string;
  instructions: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  permissions: string[];
  version: number;
  enabled: boolean;
};

export type SkillExecutionInput = {
  skillId: string;
  input: Record<string, unknown>;
};

export type SkillExecutionResult = {
  skillId: string;
  version: number;
  prompt: string;
  outputSchema: Record<string, unknown>;
};

const registry = new Map<string, SkillDefinition>();
const schemaTypes = new Set([
  "array",
  "boolean",
  "integer",
  "null",
  "number",
  "object",
  "string",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function schemaProblems(
  schema: Record<string, unknown>,
  path: string,
  depth = 0,
): string[] {
  const problems: string[] = [];
  if (depth > 12) return [`${path} is nested too deeply`];
  if (Object.keys(schema).length > 100) return [`${path} has too many schema fields`];
  if (schema.$ref !== undefined || schema.anyOf !== undefined || schema.oneOf !== undefined) {
    problems.push(`${path} uses an unsupported schema feature`);
  }
  if (
    schema.type !== undefined &&
    (typeof schema.type !== "string" || !schemaTypes.has(schema.type))
  ) {
    problems.push(`${path}.type is unsupported`);
  }
  if (schema.enum !== undefined && (!Array.isArray(schema.enum) || schema.enum.length > 100)) {
    problems.push(`${path}.enum must contain at most 100 values`);
  }
  if (schema.required !== undefined && (
    !Array.isArray(schema.required) ||
    !schema.required.every((item) => typeof item === "string")
  )) {
    problems.push(`${path}.required must be an array of strings`);
  }
  if (schema.properties !== undefined) {
    if (!isRecord(schema.properties)) {
      problems.push(`${path}.properties must be an object`);
    } else {
      for (const [key, property] of Object.entries(schema.properties)) {
        if (!isRecord(property)) {
          problems.push(`${path}.properties.${key} must be a schema object`);
        } else {
          problems.push(...schemaProblems(property, `${path}.properties.${key}`, depth + 1));
        }
      }
    }
  }
  if (schema.items !== undefined) {
    if (!isRecord(schema.items)) {
      problems.push(`${path}.items must be a schema object`);
    } else {
      problems.push(...schemaProblems(schema.items, `${path}.items`, depth + 1));
    }
  }
  for (const key of ["minLength", "maxLength", "minItems", "maxItems", "minimum", "maximum"]) {
    if (
      schema[key] !== undefined &&
      (typeof schema[key] !== "number" || !Number.isFinite(schema[key]))
    ) {
      problems.push(`${path}.${key} must be a finite number`);
    }
  }
  return problems;
}

export function validateSkillSchema(
  schema: Record<string, unknown>,
  label = "schema",
): string[] {
  return schemaProblems(schema, label).slice(0, 20);
}

function matchesType(value: unknown, type: string): boolean {
  switch (type) {
    case "array": return Array.isArray(value);
    case "boolean": return typeof value === "boolean";
    case "integer": return typeof value === "number" && Number.isInteger(value);
    case "null": return value === null;
    case "number": return typeof value === "number" && Number.isFinite(value);
    case "object": return isRecord(value);
    case "string": return typeof value === "string";
    default: return false;
  }
}

/** Validate a payload against the bounded JSON Schema subset used by skills. */
export function validateSkillPayload(
  schema: Record<string, unknown>,
  value: unknown,
  label = "value",
): string[] {
  const problems: string[] = [];
  const visit = (
    currentSchema: Record<string, unknown>,
    currentValue: unknown,
    path: string,
    depth: number,
  ) => {
    if (depth > 12 || problems.length >= 20) return;
    if (typeof currentSchema.type === "string" && !matchesType(currentValue, currentSchema.type)) {
      problems.push(`${path} must be ${currentSchema.type}`);
      return;
    }
    if (
      Array.isArray(currentSchema.enum) &&
      !currentSchema.enum.some((candidate) => JSON.stringify(candidate) === JSON.stringify(currentValue))
    ) {
      problems.push(`${path} must match an allowed value`);
    }
    if (typeof currentValue === "string") {
      if (typeof currentSchema.minLength === "number" && currentValue.length < currentSchema.minLength) {
        problems.push(`${path} is shorter than minLength`);
      }
      if (typeof currentSchema.maxLength === "number" && currentValue.length > currentSchema.maxLength) {
        problems.push(`${path} exceeds maxLength`);
      }
    }
    if (typeof currentValue === "number") {
      if (typeof currentSchema.minimum === "number" && currentValue < currentSchema.minimum) {
        problems.push(`${path} is below minimum`);
      }
      if (typeof currentSchema.maximum === "number" && currentValue > currentSchema.maximum) {
        problems.push(`${path} exceeds maximum`);
      }
    }
    if (Array.isArray(currentValue)) {
      if (typeof currentSchema.minItems === "number" && currentValue.length < currentSchema.minItems) {
        problems.push(`${path} has fewer than minItems`);
      }
      if (typeof currentSchema.maxItems === "number" && currentValue.length > currentSchema.maxItems) {
        problems.push(`${path} exceeds maxItems`);
      }
      if (isRecord(currentSchema.items)) {
        currentValue.forEach((item, index) =>
          visit(currentSchema.items as Record<string, unknown>, item, `${path}[${index}]`, depth + 1),
        );
      }
    }
    if (isRecord(currentValue) && isRecord(currentSchema.properties)) {
      const required = Array.isArray(currentSchema.required)
        ? currentSchema.required.filter((item): item is string => typeof item === "string")
        : [];
      for (const key of required) {
        if (!(key in currentValue)) problems.push(`${path}.${key} is required`);
      }
      for (const [key, child] of Object.entries(currentValue)) {
        const propertySchema = currentSchema.properties[key];
        if (isRecord(propertySchema)) {
          visit(propertySchema, child, `${path}.${key}`, depth + 1);
        } else if (currentSchema.additionalProperties === false) {
          problems.push(`${path}.${key} is not allowed`);
        }
      }
    }
  };
  visit(schema, value, label, 0);
  return problems.slice(0, 20);
}

export function validateSkillDefinition(skill: SkillDefinition): string[] {
  const problems: string[] = [];
  if (!skill.id?.trim()) problems.push("Skill id is required");
  if (!skill.name?.trim()) problems.push("Skill name is required");
  if (!skill.instructions?.trim()) problems.push("Skill instructions are required");
  if (!["universal", "language", "framework"].includes(skill.category)) {
    problems.push("Invalid skill category");
  }
  if (!Number.isInteger(skill.version) || skill.version < 1) {
    problems.push("Skill version must be a positive integer");
  }
  if (!Array.isArray(skill.permissions)) problems.push("Skill permissions must be an array");
  if (!skill.inputSchema || typeof skill.inputSchema !== "object") {
    problems.push("Skill input schema is required");
  }
  if (!skill.outputSchema || typeof skill.outputSchema !== "object") {
    problems.push("Skill output schema is required");
  }
  if (isRecord(skill.inputSchema)) {
    problems.push(...validateSkillSchema(skill.inputSchema, "inputSchema"));
  }
  if (isRecord(skill.outputSchema)) {
    problems.push(...validateSkillSchema(skill.outputSchema, "outputSchema"));
  }
  if (
    Array.isArray(skill.permissions) &&
    skill.permissions.some((permission) => !permission.trim() || permission.length > 100)
  ) {
    problems.push("Skill permissions must be non-empty strings of 100 characters or fewer");
  }
  return problems;
}

export function registerSkill(skill: SkillDefinition): void {
  const problems = validateSkillDefinition(skill);
  if (problems.length) throw new Error(problems.join("; "));
  registry.set(skill.id, skill);
}

export function getSkill(skillId: string): SkillDefinition | undefined {
  return registry.get(skillId);
}

export function listSkills(category?: SkillCategory): readonly SkillDefinition[] {
  return [...registry.values()].filter(
    (skill) => skill.enabled && (!category || skill.category === category),
  );
}

export function executeSkill(
  request: SkillExecutionInput,
  role: "USER" | "ADMIN" = "USER",
): SkillExecutionResult {
  const skill = getSkill(request.skillId);
  if (!skill) throw new Error("Skill not found");
  if (!skill.enabled) throw new Error("Skill is disabled");
  if (!isRecord(request.input)) throw new Error("Skill input must be an object");
  const inputProblems = validateSkillPayload(skill.inputSchema, request.input, "input");
  if (inputProblems.length) throw new Error(inputProblems.join("; "));
  if (role !== "ADMIN") {
    for (const permission of skill.permissions) {
      if (permission.startsWith("destructive.")) {
        throw new Error(`Administrator approval required for permission: ${permission}`);
      }
    }
  }
  const input = Object.entries(request.input)
    .filter(([, value]) => typeof value !== "undefined")
    .map(([key, value]) => `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`)
    .join("\n");
  return {
    skillId: skill.id,
    version: skill.version,
    prompt: `${skill.instructions}\n\nInput:\n${input || "(none)"}`,
    outputSchema: skill.outputSchema,
  };
}

function universalSkill(
  id: string,
  name: string,
  instructions: string,
  permissions: string[] = [],
): SkillDefinition {
  return {
    id,
    name,
    description: `${name} skill`,
    category: "universal",
    instructions,
    inputSchema: { type: "object", properties: { code: { type: "string" } } },
    outputSchema: { type: "object", properties: { result: { type: "string" } } },
    permissions,
    version: 1,
    enabled: true,
  };
}

function catalogSkill(
  id: string,
  name: string,
  category: "language" | "framework",
  focus: string,
): SkillDefinition {
  return {
    id,
    name,
    description: `Apply Codevia AI's ${name} conventions and checks.`,
    category,
    ...(category === "language" ? { language: id.replace("language-", "") } : { framework: id.replace("framework-", "") }),
    instructions: `${focus} Follow the existing project conventions, preserve behavior, identify assumptions, and include focused verification steps.`,
    inputSchema: {
      type: "object",
      properties: {
        task: { type: "string", minLength: 1, maxLength: 4000 },
        code: { type: "string", maxLength: 50000 },
      },
      required: ["task"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        result: { type: "string", minLength: 1, maxLength: 12000 },
        tests: { type: "array", items: { type: "string", maxLength: 500 } },
      },
      required: ["result"],
      additionalProperties: false,
    },
    permissions: [],
    version: 1,
    enabled: true,
  };
}

export const BUILTIN_SKILLS: readonly SkillDefinition[] = [
  universalSkill("code-review", "Code Review", "Review code for correctness, security, maintainability and test gaps."),
  universalSkill("debugging", "Debugging", "Diagnose the reported failure, identify the root cause and propose a bounded fix."),
  universalSkill("refactoring", "Refactoring", "Improve clarity and maintainability without changing observable behavior."),
  universalSkill("security-review", "Security Review", "Audit code for exploitable vulnerabilities and report severity with remediation."),
  universalSkill("test-generation", "Test Generation", "Generate focused success, validation and failure tests."),
  universalSkill("documentation", "Documentation", "Produce accurate technical documentation from the supplied project context."),
  catalogSkill("language-java", "Java", "language", "Use Java language conventions, explicit types, exception safety, and the project's Maven or Gradle setup."),
  catalogSkill("language-javascript", "JavaScript", "language", "Use modern JavaScript, preserve runtime compatibility, and account for asynchronous and browser/Node.js behavior."),
  catalogSkill("language-typescript", "TypeScript", "language", "Use strict TypeScript types, narrow unknown input, and keep public API contracts type-safe."),
  catalogSkill("language-python", "Python", "language", "Use Python conventions, explicit resource handling, type hints where appropriate, and the project's test runner."),
  catalogSkill("language-csharp", "C#", "language", "Use idiomatic C#, nullable safety, async correctness, and the existing .NET project configuration."),
  catalogSkill("language-php", "PHP", "language", "Use supported PHP syntax, strict input validation, Composer conventions, and safe database access."),
  catalogSkill("language-sql", "SQL", "language", "Use parameterized SQL, explicit transaction boundaries, portable schema changes, and query-plan-aware indexes."),
  catalogSkill("framework-nodejs", "Node.js", "framework", "Use Node.js APIs safely, avoid blocking the event loop, and respect the repository's module and package-manager conventions."),
  catalogSkill("framework-react", "React", "framework", "Use accessible React components, stable state updates, effect cleanup, and the repository's styling conventions."),
  catalogSkill("framework-spring-boot", "Spring Boot", "framework", "Use Spring dependency injection, validation, transaction boundaries, and the project's Maven or Gradle conventions."),
  catalogSkill("framework-django", "Django", "framework", "Use Django forms/serializers for validation, ORM-safe queries, migrations, and the existing app boundaries."),
  catalogSkill("framework-laravel", "Laravel", "framework", "Use Laravel validation, policies, Eloquent relationships, migrations, and queued work where appropriate."),
  catalogSkill("framework-aspnet-core", "ASP.NET Core", "framework", "Use ASP.NET Core dependency injection, model validation, authorization policies, and async service boundaries."),
];

for (const skill of BUILTIN_SKILLS) registerSkill(skill);
