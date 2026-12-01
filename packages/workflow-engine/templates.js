/** Built-in, admin-visible workflow templates. */
export const WORKFLOW_TEMPLATES = [
    {
        id: "bug-fixing",
        name: "Bug fixing",
        description: "Analyze an error, identify the language, generate a fix, and validate it.",
        steps: [
            { id: "analyze", kind: "analysis", title: "Analyze error and project context", timeoutSeconds: 60, maxRetries: 1, requiresApproval: false },
            { id: "diagnose", kind: "ai", title: "Diagnose root cause", input: "Diagnose the reported error and identify the root cause.", timeoutSeconds: 120, maxRetries: 1, requiresApproval: false },
            { id: "fix", kind: "ai", title: "Generate fix", input: "Generate a minimal, reviewed fix for the diagnosed cause.", timeoutSeconds: 120, maxRetries: 1, requiresApproval: false },
            { id: "approval", kind: "approval", title: "Approve the proposed fix", timeoutSeconds: 300, maxRetries: 0, requiresApproval: true },
            {
                id: "validate",
                kind: "validation",
                title: "Validate the fix output",
                timeoutSeconds: 30,
                maxRetries: 0,
                requiresApproval: false,
                validation: {
                    stepId: "fix",
                    schema: { type: "string", minLength: 1, maxLength: 8000 },
                },
            },
        ],
    },
    {
        id: "code-review",
        name: "Code review",
        description: "Structured review of a file set with severity-ranked findings.",
        steps: [
            { id: "analyze", kind: "analysis", title: "Collect project context", timeoutSeconds: 60, maxRetries: 1, requiresApproval: false },
            { id: "review", kind: "ai", title: "Review code", input: "Review the supplied code for correctness, security, and maintainability.", timeoutSeconds: 180, maxRetries: 1, requiresApproval: false },
            {
                id: "validate",
                kind: "validation",
                title: "Validate findings format",
                timeoutSeconds: 30,
                maxRetries: 0,
                requiresApproval: false,
                validation: {
                    stepId: "review",
                    schema: { type: "string", minLength: 1, maxLength: 8000 },
                },
            },
        ],
    },
    {
        id: "project-analysis",
        name: "Project analysis",
        description: "Architecture and dependency report for a mixed-language project.",
        steps: [
            { id: "analyze", kind: "analysis", title: "Scan project structure", timeoutSeconds: 90, maxRetries: 1, requiresApproval: false },
            { id: "summarize", kind: "ai", title: "Summarize architecture", input: "Summarize the architecture, frameworks, and risks from the project analysis.", timeoutSeconds: 150, maxRetries: 1, requiresApproval: false },
        ],
    },
    {
        id: "feature-development",
        name: "Feature development",
        description: "Analyze an owned project, propose a bounded implementation plan, and validate the generated proposal.",
        steps: [
            { id: "analyze", kind: "analysis", title: "Analyze project context", timeoutSeconds: 90, maxRetries: 1, requiresApproval: false },
            { id: "plan", kind: "ai", title: "Plan the feature", input: "Create a bounded implementation plan for the requested feature. Do not claim files were changed.", timeoutSeconds: 180, maxRetries: 1, requiresApproval: false },
            {
                id: "validate",
                kind: "validation",
                title: "Validate the plan",
                timeoutSeconds: 30,
                maxRetries: 0,
                requiresApproval: false,
                validation: {
                    stepId: "plan",
                    schema: { type: "string", minLength: 1, maxLength: 8000 },
                },
            },
        ],
    },
    {
        id: "test-generation",
        name: "Test generation",
        description: "Analyze an owned project, generate focused test guidance, and validate the result.",
        steps: [
            { id: "analyze", kind: "analysis", title: "Analyze project and test conventions", timeoutSeconds: 90, maxRetries: 1, requiresApproval: false },
            { id: "generate", kind: "ai", title: "Generate focused tests", input: "Propose focused tests for the requested behavior. Do not claim tests were run or files were changed.", timeoutSeconds: 180, maxRetries: 1, requiresApproval: false },
            {
                id: "validate",
                kind: "validation",
                title: "Validate generated test guidance",
                timeoutSeconds: 30,
                maxRetries: 0,
                requiresApproval: false,
                validation: {
                    stepId: "generate",
                    schema: { type: "string", minLength: 1, maxLength: 8000 },
                },
            },
        ],
    },
];
export function workflowTemplate(id) {
    return WORKFLOW_TEMPLATES.find((template) => template.id === id);
}
