# Codevia AI -- Detailed Universal AI Software Development Platform Project Structure

## 0. Requirements status (audited 2026-12-01)

This document is the confirmed requirements baseline for the platform. Every
phase and feature described in this document is required for the final
product; a feature may not be omitted, deferred silently, or replaced with a
client-only implementation. Web and VS Code must use the same backend
contracts, authorization rules, model policy, RAG engine, memory, workflows,
and audit controls.

**Audit result: not all requirements are covered yet.** The list below records
implemented foundations, not complete phase delivery. Some earlier descriptions
overstated maturity; the coverage matrix and acceptance checklist below are the
source of truth. A directory, route, schema model, or focused unit test alone
does not establish end-to-end feature completion.

Verified foundations include shared request/provider infrastructure; a model
allowlist enforced before generation and embedding calls; nine registered
language adapters and bounded snapshot analysis; initial shared API operations;
basic RAG, persistent memory, audited workflow runs, local-agent safeguards,
schema-validated skills, a protocol-backed MCP client, sequential multi-role
agent runs, symbol search, online dependency advisory lookup, application-level
AI quotas and provider health records. Their remaining requirements are
recorded in the matrix; they are not all production-complete.

-   **Phase 1 (Foundation)** -- shared types (`packages/ai-core/types/ai-request.ts`),
    language adapter contract and registry
    (`packages/language-adapters/common/language-registry.ts`), provider routing
    (`packages/ai-engine/provider-routing.ts`), and a server-enforced
    **strict free-only model policy** (`packages/model-registry/model-policy.ts`):
    models are routable only after admin approval; a `:free` suffix or zero
    advertised price alone is not sufficient. Bounded per-user request, token
    and embedding quotas plus provider health/usage records are implemented;
    dynamic catalog capability verification remains.
-   **Phase 2 (Initial language support)** -- adapters for Java, JavaScript,
    TypeScript, Python, C#, PHP and SQL (plus HTML/CSS) with detection,
    symbol extraction, dependency parsing and build/test commands, all
    registered through the shared registry.
-   **Phase 2b (Project intelligence)** -- `packages/project-intelligence/`
    analyzes bounded file snapshots: language counts, framework detection
    (React, Next, Angular, Vue, Express, Nest, Spring Boot, Django, FastAPI,
    Flask, Laravel, Symfony, ASP.NET Core), runtime detection, dependencies,
    and suggested build/test commands.
-   **Phase 3 (Universal developer features)** -- shared code-task endpoints
    (`/api/code/generate|review|explain|modify|tests|fix|refactor`) used by
    both the web app and the VS Code extension, plus the
    `/api/code/analyze` project-analysis endpoint.
-   **Phase 4 (RAG)** -- admin-only RAG settings and task profiles
    (`src/server/rag-config.ts`), ingestion, chunking and hybrid retrieval
    (`packages/rag-engine/`), admin test-query endpoint.
-   **Phase 6 (Memory and Workflows)** -- memory engine policy with secret
    filtering and relevance ranking (`packages/memory-engine/`), persisted
    via the `ProjectMemory` table and exposed through
    `/api/memory`, `/api/memory/search`, `/api/memory/:id`; workflow engine
    with bounded validated steps, project analysis, conditions, validation,
    persisted intermediate state and approval gates
    (`packages/workflow-engine/`) exposed through `/api/workflows`.
-   **Phase 5 (MCP/local-agent hardening)** -- shared tool-permission engine
    (`packages/tool-engine/`): dangerous local-agent actions require explicit
    approval and the permission decision is stored on the job for audit. MCP
    uses streamable HTTP JSON-RPC, persistent server/tool records, admin tool
    classification, role permissions, input validation and execution records.
    The local agent enforces a command allowlist, workspace-path validation,
    secret exclusion, and output/time limits.
-   **Phase 6 continued (Workflow runs)** -- audited persisted runs via the
    `WorkflowRun` table and `/api/workflows/run` (resumable, approval
    checkpoints) plus `/api/workflows/runs` history.
-   **Phase 7 (Advanced code intelligence)** -- cross-language code
    translation endpoint (`/api/code/translate`), dependency risk/vulnerability
    analysis (`packages/code-intelligence/dependencies/vulnerability-analyzer.ts`)
    exposed through `/api/code/dependencies/risk`, and architecture analysis
    from the project-intelligence engine.
-   **Admin model policy endpoints** -- `/api/admin/models/policy`,
    `/api/admin/models/approve`, `/api/admin/models/allowed` (ADMIN role only).

### Mandatory coverage matrix

| Area | Requirement status | Current repository evidence |
| --- | --- | --- |
| Foundation and model policy | Partial | Generation and embeddings enforce the admin-approved model allowlist; daily request/token/embedding quotas and provider health/usage records exist; dynamic catalog discovery, capability verification and a full health policy remain |
| Nine initial technologies | Partial | Nine adapters and detection/contract tests exist; AST/LSP diagnostics, parser-backed semantics and comprehensive per-language build/test validation remain |
| Shared developer features | Partial | Shared API operations exist, but acceptance tests do not verify every feature across both clients |
| RAG and task profiles | Partial | Basic ingestion, retrieval and settings exist; complete source/collection/document/job administration, quality evaluation and all parser/security requirements remain |
| MCP and local agent | Partial | Streamable HTTP JSON-RPC, persisted server/tool administration, policy enforcement and execution audit are implemented; filesystem/Git integrations and DNS-pinned transport remain, and the current DNS validation has a rebinding limitation |
| Skills | Partial | Input/output schema validation, AI-backed execution persistence and universal/language/framework entries exist; comprehensive maintained libraries, richer schema support, version lifecycle and complete permissions UX remain |
| Agents | Partial | One-to-four-role sequential orchestration passes earlier results as bounded context and persists runs/tasks/executions; parallel scheduling, retries, cancellation/resume and end-to-end client workflows remain |
| Memory and workflows | Partial | Memory persistence/isolation and persisted workflows with project analysis, bounded conditions/validation and intermediate state exist; complete step types, side effects, timeouts/cancellation and retention/access administration remain |
| Advanced code intelligence | Partial | Adapter-based symbol definition/reference search, translation, migration planning and exact-version OSV lookup exist; AST/LSP-grade semantics, broader ecosystems and resilient advisory caching remain |
| Production readiness | Partial | Quotas, usage/provider-health records, monitoring metrics, security headers, sanitized unexpected API errors, deployment smoke and checksum/archive/restore-smoke scripts exist; automated retention/alerting and a successful authorized staging restore have not been verified |
| Web and VS Code parity | Partial | Both clients now run the same server-owned workflow templates and approval gates; the Web admin page exposes MCP management, but equivalent skills/agents/MCP/memory administration and comprehensive feature-by-feature end-to-end parity are not verified |

Phase 8 (production readiness) and any remaining partial or missing area are
delivery gates, not optional enhancements. Implementation is complete only
when all acceptance checklist items below are met and verified.

## 1. Purpose and architecture principles

Codevia AI is a **Universal AI Software Development Platform**, not a
Java-only assistant.

The first implementation target supports:

-   Java
-   Node.js
-   React
-   Python
-   JavaScript
-   TypeScript
-   C#
-   PHP
-   SQL

The architecture must allow additional languages and frameworks to be
added through adapters without rewriting the AI orchestration engine.

Core principles:

1.  One shared backend for the Web App and VS Code extension.
2.  One language-independent AI orchestration core.
3.  One shared code-intelligence and project-intelligence layer.
4.  Language-specific capabilities are implemented through adapters.
5.  Framework adapters extend language adapters rather than duplicating
    them.
6.  Provider credentials remain server-side.
7.  Strict free-only model policy is enforced by the backend.
8.  RAG source management is admin-only; developers have read-only
    retrieval access.
9.  MCP tools, local execution and agent actions are
    permission-controlled and audited.
10. Implement incrementally, preserving existing functionality and
    infrastructure.

## 2. High-level architecture

``` text
┌─────────────────────────────────────────────────────────────┐
│                       CLIENT APPLICATIONS                   │
│              Web App · VS Code Extension · Local Agent       │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                  SHARED API AND SECURITY                     │
│       Authentication · RBAC · API · Quotas · Audit Logs      │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                    UNIVERSAL AI CORE                         │
│ Orchestration · Model Router · Agents · Workflows · Prompts  │
│          Skills · MCP · Memory · Response Validation         │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│               UNIVERSAL CODE INTELLIGENCE                    │
│ Detection · Parsing · AST · Symbols · LSP · Diagnostics      │
│       Dependencies · Search · Indexing · Project Context     │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                LANGUAGE / FRAMEWORK ADAPTERS                 │
│ Java · Node.js · React · Python · JavaScript · TypeScript    │
│                       C# · PHP · SQL                          │
└──────────────────────────────┬──────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────┐
│                 KNOWLEDGE AND INFRASTRUCTURE                 │
│ RAG · PostgreSQL/pgvector · Supabase · Local Execution        │
│       OpenRouter · Verified-free Z.ai · Optional Ollama      │
└─────────────────────────────────────────────────────────────┘
```

The AI core consumes normalized project context, language capabilities
and tool results. It must not contain Java-, Python- or React-specific
implementation logic.

## 3. Complete target directory structure

This is a target structure for gradual migration. It is not a
requirement to move every existing file immediately.

``` text
codevia-ai/
│
├── apps/
│   ├── web/
│   │   ├── public/
│   │   │   ├── images/
│   │   │   ├── icons/
│   │   │   └── logo/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── App.tsx
│   │   │   │   ├── router.tsx
│   │   │   │   ├── providers.tsx
│   │   │   │   └── app-config.ts
│   │   │   ├── components/
│   │   │   │   ├── layout/
│   │   │   │   ├── navigation/
│   │   │   │   ├── editor/
│   │   │   │   ├── chat/
│   │   │   │   ├── forms/
│   │   │   │   ├── dialogs/
│   │   │   │   └── common/
│   │   │   ├── features/
│   │   │   │   ├── authentication/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── projects/
│   │   │   │   ├── ai-chat/
│   │   │   │   ├── code-generation/
│   │   │   │   ├── code-explanation/
│   │   │   │   ├── code-review/
│   │   │   │   ├── debugging/
│   │   │   │   ├── refactoring/
│   │   │   │   ├── test-generation/
│   │   │   │   ├── project-analysis/
│   │   │   │   ├── code-translation/
│   │   │   │   ├── rag-knowledge/
│   │   │   │   ├── skills/
│   │   │   │   ├── agents/
│   │   │   │   ├── workflows/
│   │   │   │   ├── memory/
│   │   │   │   ├── mcp/
│   │   │   │   ├── github/
│   │   │   │   └── admin/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── stores/
│   │   │   ├── contexts/
│   │   │   ├── types/
│   │   │   ├── utils/
│   │   │   └── styles/
│   │   └── package.json
│   │
│   └── vscode-extension/
│       ├── resources/
│       │   ├── icons/
│       │   └── images/
│       ├── src/
│       │   ├── extension.ts
│       │   ├── commands/
│       │   │   ├── chat.command.ts
│       │   │   ├── explain-code.command.ts
│       │   │   ├── generate-code.command.ts
│       │   │   ├── fix-code.command.ts
│       │   │   ├── review-file.command.ts
│       │   │   ├── review-project.command.ts
│       │   │   ├── generate-tests.command.ts
│       │   │   ├── analyze-project.command.ts
│       │   │   ├── ask-project.command.ts
│       │   │   ├── run-workflow.command.ts
│       │   │   └── translate-code.command.ts
│       │   ├── providers/
│       │   │   ├── chat-view.provider.ts
│       │   │   ├── project-tree.provider.ts
│       │   │   ├── diagnostics.provider.ts
│       │   │   └── code-actions.provider.ts
│       │   ├── panels/
│       │   │   ├── chat/
│       │   │   ├── project-analysis/
│       │   │   ├── workflows/
│       │   │   └── settings/
│       │   ├── services/
│       │   │   ├── api-client.ts
│       │   │   ├── auth-service.ts
│       │   │   ├── workspace-service.ts
│       │   │   ├── context-service.ts
│       │   │   └── diagnostics-service.ts
│       │   ├── language/
│       │   │   ├── language-detection.ts
│       │   │   └── language-support.ts
│       │   ├── configuration/
│       │   ├── types/
│       │   └── utils/
│       └── package.json
│
├── src/
│   └── server/
│       ├── index.ts
│       ├── api/
│       │   ├── router.ts
│       │   ├── middleware/
│       │   ├── controllers/
│       │   ├── validators/
│       │   └── response/
│       ├── auth/
│       │   ├── authentication.service.ts
│       │   ├── session.service.ts
│       │   ├── oauth.service.ts
│       │   └── github-auth.service.ts
│       ├── authorization/
│       │   ├── rbac.service.ts
│       │   ├── permissions.service.ts
│       │   ├── policies/
│       │   └── guards/
│       ├── users/
│       ├── projects/
│       ├── conversations/
│       ├── files/
│       ├── github/
│       ├── ai/
│       │   ├── ai.service.ts
│       │   ├── ai.controller.ts
│       │   ├── ai-request.service.ts
│       │   └── ai-response.service.ts
│       ├── providers/
│       ├── model-registry/
│       ├── rag/
│       ├── skills/
│       ├── agents/
│       ├── workflows/
│       ├── mcp/
│       ├── memory/
│       ├── code-intelligence/
│       ├── local-agent/
│       ├── admin/
│       ├── usage/
│       ├── monitoring/
│       ├── audit/
│       └── notifications/
│
├── packages/
│   ├── ai-core/
│   ├── ai-providers/
│   ├── model-registry/
│   ├── code-intelligence/
│   ├── language-adapters/
│   ├── framework-adapters/
│   ├── project-intelligence/
│   ├── rag-engine/
│   ├── skills-engine/
│   ├── agent-engine/
│   ├── workflow-engine/
│   ├── mcp-engine/
│   ├── memory-engine/
│   ├── tool-engine/
│   ├── security/
│   ├── shared-types/
│   └── utilities/
│
├── agent/
│   └── src/
│       ├── index.ts
│       ├── connection/
│       ├── workspace/
│       ├── filesystem/
│       ├── terminal/
│       ├── git/
│       ├── build/
│       ├── testing/
│       ├── diagnostics/
│       ├── permissions/
│       ├── sandbox/
│       └── logging/
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed/
│
├── netlify/
│   └── functions/
│       ├── api.ts
│       ├── auth.ts
│       ├── github.ts
│       └── background/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── e2e/
│   ├── security/
│   ├── ai/
│   ├── languages/
│   ├── rag/
│   ├── agents/
│   ├── workflows/
│   └── fixtures/
│
├── docs/
│   ├── architecture/
│   ├── api/
│   ├── database/
│   ├── languages/
│   ├── ai-model-policy/
│   ├── rag/
│   ├── skills/
│   ├── mcp/
│   ├── agents/
│   ├── workflows/
│   ├── security/
│   ├── deployment/
│   └── development-guidelines/
│
├── scripts/
├── .env.example
├── .gitignore
├── netlify.toml
├── package.json
├── tsconfig.json
└── README.md
```

## 4. Universal AI Core

**Location:** `packages/ai-core/`

``` text
ai-core/
├── index.ts
├── orchestration/
│   ├── orchestrator.ts
│   ├── request-classifier.ts
│   ├── task-planner.ts
│   ├── execution-planner.ts
│   ├── context-builder.ts
│   ├── execution-manager.ts
│   └── result-aggregator.ts
├── model-router/
│   ├── model-router.ts
│   ├── routing-policy.ts
│   ├── task-model-matcher.ts
│   ├── fallback-manager.ts
│   ├── model-capabilities.ts
│   └── cost-policy.ts
├── prompt-engine/
│   ├── prompt-manager.ts
│   ├── prompt-templates.ts
│   ├── prompt-builder.ts
│   ├── system-instructions.ts
│   └── context-formatter.ts
├── response/
│   ├── response-parser.ts
│   ├── response-validator.ts
│   ├── code-extractor.ts
│   ├── structured-output.ts
│   └── error-handler.ts
├── interfaces/
│   ├── ai-provider.interface.ts
│   ├── language-adapter.interface.ts
│   ├── tool.interface.ts
│   ├── agent.interface.ts
│   ├── skill.interface.ts
│   └── workflow.interface.ts
└── types/
    ├── ai-request.ts
    ├── ai-response.ts
    ├── ai-task.ts
    ├── execution-context.ts
    └── orchestration-result.ts
```

Responsibilities:

  -----------------------------------------------------------------------
  Module                              Responsibility
  ----------------------------------- -----------------------------------
  Orchestration                       Coordinates an AI request from
                                      intake to final result

  Request Classifier                  Identifies the task type and
                                      required capabilities

  Task Planner                        Breaks complex requests into
                                      bounded steps

  Context Builder                     Combines project, conversation and
                                      retrieved context

  Model Router                        Selects an approved model for the
                                      task

  Fallback Manager                    Handles failures without violating
                                      model policy

  Prompt Engine                       Builds reusable, versioned prompts

  Response Validator                  Validates structured output and
                                      code response formats

  Result Aggregator                   Combines results from tools, agents
                                      and workflows
  -----------------------------------------------------------------------

Example request flow:

``` text
User request
    |
    v
Request classifier
    |
    v
Task planner
    |
    v
Project intelligence
    |
    v
RAG retrieval and skill selection
    |
    v
Agent / tool coordination
    |
    v
Model router
    |
    v
Approved AI provider
    |
    v
Response validation
    |
    v
Optional local build/test validation
    |
    v
Final response
```

The orchestrator coordinates operations. It does not directly parse Java
files or execute terminal commands.

## 5. AI Providers and Model Registry

**Locations:** `packages/ai-providers/` and `packages/model-registry/`

``` text
ai-providers/
├── index.ts
├── interfaces/
│   └── provider.interface.ts
├── openrouter/
│   ├── openrouter.provider.ts
│   ├── openrouter.client.ts
│   ├── openrouter.models.ts
│   └── openrouter.errors.ts
├── zai/
│   ├── zai.provider.ts
│   ├── zai.client.ts
│   └── zai.models.ts
├── ollama/
│   ├── ollama.provider.ts
│   ├── ollama.client.ts
│   └── ollama.models.ts
└── provider-registry.ts

model-registry/
├── index.ts
├── model-catalog.ts
├── model-capabilities.ts
├── approved-models.ts
├── pricing-verification.ts
├── model-policy.ts
├── quota-manager.ts
└── model-health.ts
```

Responsibilities:

-   Connect to AI providers through a common provider interface.
-   Keep API keys on the server.
-   Maintain an admin-controlled approved-model registry.
-   Verify zero-cost eligibility before enabling a model.
-   Track context length, tool-calling support and other capabilities.
-   Enforce rate limits and quotas.
-   Handle provider errors and health checks.
-   Reject unapproved or paid models.
-   Never silently fall back to a paid provider.

For a strict free-only policy, a `:free` model suffix or trial credit
balance alone is not sufficient proof of a permanent zero-cost
entitlement. Apply explicit approval and pricing/entitlement checks.
Optional local inference should be treated as a separate provider
category.

## 6. Universal Code Intelligence

**Location:** `packages/code-intelligence/`

``` text
code-intelligence/
├── detection/
│   ├── language-detector.ts
│   ├── file-detector.ts
│   ├── framework-detector.ts
│   └── project-detector.ts
├── parsing/
│   ├── parser-manager.ts
│   ├── tree-sitter-manager.ts
│   ├── parser-registry.ts
│   └── parse-result.ts
├── ast/
│   ├── ast-normalizer.ts
│   ├── ast-traverser.ts
│   ├── node-extractor.ts
│   └── syntax-analyzer.ts
├── symbols/
│   ├── symbol-indexer.ts
│   ├── class-indexer.ts
│   ├── function-indexer.ts
│   ├── method-indexer.ts
│   └── variable-indexer.ts
├── references/
│   ├── reference-resolver.ts
│   ├── definition-finder.ts
│   ├── usage-finder.ts
│   └── cross-file-reference.ts
├── diagnostics/
│   ├── diagnostics-manager.ts
│   ├── diagnostic-normalizer.ts
│   └── severity-mapper.ts
├── dependencies/
│   ├── dependency-analyzer.ts
│   ├── dependency-resolver.ts
│   └── vulnerability-analyzer.ts
├── search/
│   ├── code-search.ts
│   ├── symbol-search.ts
│   └── semantic-code-search.ts
├── lsp/
│   ├── lsp-manager.ts
│   ├── lsp-client.ts
│   └── lsp-registry.ts
└── indexing/
    ├── project-indexer.ts
    ├── file-indexer.ts
    ├── incremental-indexer.ts
    └── index-manager.ts
```

Technology responsibilities:

  -----------------------------------------------------------------------
  Technology                          Responsibility
  ----------------------------------- -----------------------------------
  Tree-sitter                         Syntax parsing and AST extraction

  Language Server Protocol            Definitions, references,
                                      diagnostics and completion

  Compilers                           Actual compilation and validation

  Linters                             Code quality and style checks

  Git                                 Change detection and diff analysis

  Dependency analyzers                Dependency and version analysis

  Semgrep                             Static analysis and security rules

  SCIP / LSIF                         Cross-file and cross-project code
                                      navigation
  -----------------------------------------------------------------------

Tree-sitter alone does not provide complete semantic understanding.
Combine syntax parsing with language servers, compilers and
language-specific tools.

### Initial language support matrix

  -----------------------------------------------------------------------
  Technology              Parsing / intelligence  Runtime / build tools
  ----------------------- ----------------------- -----------------------
  Java                    Java parser and Java    JDK, Maven, Gradle
                          LSP                     

  Node.js                 JavaScript / TypeScript Node.js, npm, pnpm,
                          intelligence            yarn

  React                   JSX / TSX via           React tooling, Vite,
                          JavaScript / TypeScript Next.js

  Python                  Python parser and       Python, pip, Poetry
                          language server         

  JavaScript              JavaScript parser and   Node.js and browser
                          LSP                     

  TypeScript              TypeScript parser and   TypeScript compiler
                          language service        

  C#                      C# parser and language  .NET SDK
                          server                  

  PHP                     PHP parser and language PHP, Composer
                          server                  

  SQL                     SQL parser and database PostgreSQL and other
                          tooling                 supported databases
  -----------------------------------------------------------------------

## 7. Language Adapters

**Location:** `packages/language-adapters/`

``` text
language-adapters/
├── common/
│   ├── language-adapter.interface.ts
│   ├── language-context.ts
│   ├── language-result.ts
│   ├── language-config.ts
│   └── language-registry.ts
├── java/
│   ├── index.ts
│   ├── java.adapter.ts
│   ├── java.parser.ts
│   ├── java.symbols.ts
│   ├── java.diagnostics.ts
│   ├── java.dependencies.ts
│   ├── java.build.ts
│   ├── java.testing.ts
│   └── java.config.ts
├── javascript/
│   ├── index.ts
│   ├── javascript.adapter.ts
│   ├── javascript.parser.ts
│   ├── javascript.symbols.ts
│   └── javascript.config.ts
├── typescript/
│   ├── index.ts
│   ├── typescript.adapter.ts
│   ├── typescript.parser.ts
│   ├── typescript.symbols.ts
│   └── typescript.config.ts
├── python/
│   ├── index.ts
│   ├── python.adapter.ts
│   ├── python.parser.ts
│   ├── python.symbols.ts
│   ├── python.dependencies.ts
│   ├── python.testing.ts
│   └── python.config.ts
├── csharp/
│   ├── index.ts
│   ├── csharp.adapter.ts
│   ├── csharp.parser.ts
│   ├── csharp.dependencies.ts
│   └── csharp.config.ts
├── php/
│   ├── index.ts
│   ├── php.adapter.ts
│   ├── php.parser.ts
│   ├── php.dependencies.ts
│   └── php.config.ts
└── sql/
    ├── index.ts
    ├── sql.adapter.ts
    ├── sql.parser.ts
    ├── sql.schema-analyzer.ts
    ├── sql.query-analyzer.ts
    └── sql.config.ts
```

Every adapter should implement a shared contract for:

-   Language and file detection.
-   Parsing and normalized parse results.
-   Symbol extraction.
-   Diagnostics.
-   Dependency discovery.
-   Build and test commands.
-   Language-specific context construction.

Node.js and React should reuse JavaScript/TypeScript parsing and code
intelligence. They should contribute runtime- and framework-specific
capabilities instead of duplicating parsers.

## 8. Framework Adapters

**Location:** `packages/framework-adapters/`

``` text
framework-adapters/
├── java/
│   └── spring-boot/
│       ├── index.ts
│       ├── spring.adapter.ts
│       ├── spring.project.ts
│       ├── spring.dependencies.ts
│       └── spring.skills.ts
├── javascript/
│   ├── nodejs/
│   │   ├── index.ts
│   │   ├── node.adapter.ts
│   │   ├── node.project.ts
│   │   └── node.dependencies.ts
│   └── react/
│       ├── index.ts
│       ├── react.adapter.ts
│       ├── react.components.ts
│       ├── react.hooks.ts
│       └── react.project.ts
├── typescript/
│   ├── nestjs/
│   ├── nextjs/
│   └── angular/
├── python/
│   ├── django/
│   └── fastapi/
├── csharp/
│   └── aspnet-core/
└── php/
    └── laravel/
```

Framework adapters add framework-specific conventions, project
discovery, dependency analysis and skills. They should reuse the
underlying language adapter.

## 9. Project Intelligence Engine

**Location:** `packages/project-intelligence/`

``` text
project-intelligence/
├── index.ts
├── discovery/
│   ├── project-scanner.ts
│   ├── project-detector.ts
│   ├── file-discovery.ts
│   ├── ignore-manager.ts
│   └── project-config-reader.ts
├── analysis/
│   ├── project-analyzer.ts
│   ├── architecture-analyzer.ts
│   ├── module-analyzer.ts
│   ├── api-analyzer.ts
│   ├── database-analyzer.ts
│   └── dependency-graph.ts
├── context/
│   ├── project-context.ts
│   ├── file-context.ts
│   ├── symbol-context.ts
│   ├── change-context.ts
│   └── context-priority.ts
├── git/
│   ├── git-manager.ts
│   ├── diff-analyzer.ts
│   ├── branch-context.ts
│   └── commit-context.ts
├── architecture/
│   ├── architecture-map.ts
│   ├── component-graph.ts
│   └── dependency-graph.ts
└── reporting/
    ├── project-report.ts
    ├── analysis-summary.ts
    └── risk-report.ts
```

Example project-analysis flow:

``` text
Project scanner
    -> File discovery
    -> Language detection
    -> Framework detection
    -> Language adapters
    -> Dependency analysis
    -> Architecture analysis
    -> Unified project context
    -> AI orchestration
```

This supports mixed-language repositories, for example Java services,
TypeScript frontend code, SQL migrations and Python scripts in one
project.

## 10. RAG Knowledge Engine

**Location:** `packages/rag-engine/` and `src/server/rag/`

``` text
rag-engine/
├── ingestion/
│   ├── ingestion-manager.ts
│   ├── url-ingestion.ts
│   ├── github-ingestion.ts
│   ├── document-ingestion.ts
│   └── source-validator.ts
├── parsers/
│   ├── html-parser.ts
│   ├── markdown-parser.ts
│   ├── pdf-parser.ts
│   ├── document-parser.ts
│   └── source-code-parser.ts
├── chunking/
│   ├── chunk-manager.ts
│   ├── text-chunker.ts
│   ├── code-chunker.ts
│   └── metadata-extractor.ts
├── embeddings/
│   ├── embedding-manager.ts
│   ├── embedding-provider.ts
│   └── embedding-cache.ts
├── indexing/
│   ├── vector-indexer.ts
│   ├── fulltext-indexer.ts
│   └── incremental-indexer.ts
├── retrieval/
│   ├── retrieval-manager.ts
│   ├── vector-search.ts
│   ├── fulltext-search.ts
│   ├── hybrid-search.ts
│   ├── rrf-ranker.ts
│   └── reranker.ts
├── context/
│   ├── rag-context-builder.ts
│   ├── citation-builder.ts
│   └── relevance-filter.ts
└── security/
    ├── source-permissions.ts
    ├── secret-filter.ts
    └── tenant-isolation.ts
```

Suggested RAG metadata:

``` text
document_id
collection_id
project_id
file_path
language
framework
symbol_name
symbol_type
start_line
end_line
source_type
content
embedding
created_at
```

Recommended sources:

-   Official documentation URLs.
-   Approved GitHub repositories.
-   Technical documents.
-   Programming guides.
-   Admin-approved internal knowledge.

### RAG administration UI

``` text
apps/web/src/features/admin/rag/
├── pages/
│   ├── rag-dashboard.tsx
│   ├── sources-page.tsx
│   ├── collections-page.tsx
│   ├── indexing-jobs-page.tsx
│   └── rag-logs-page.tsx
├── components/
│   ├── source-form.tsx
│   ├── collection-form.tsx
│   ├── indexing-status.tsx
│   └── document-list.tsx
└── services/
    └── rag-admin-api.ts
```

RAG authorization rules:

-   Admins can create, update, delete and index knowledge sources.
-   Developers can search and retrieve approved knowledge.
-   Developers cannot manage RAG sources through either Web or VS Code.
-   Enforce the restriction in server-side authorization, not only in
    the UI.
-   Isolate project and tenant data.
-   Exclude credentials, private keys and other secrets from ingestion.
-   Validate external URLs and GitHub sources to mitigate SSRF and
    malicious content risks.

Start with URL ingestion and text extraction. Add embeddings and hybrid
search when ingestion is reliable. Embedding providers must also comply
with the free-only policy.

## 11. Skills Engine

**Location:** `packages/skills-engine/`

``` text
skills-engine/
├── registry/
│   ├── skill-registry.ts
│   ├── skill-loader.ts
│   └── skill-version-manager.ts
├── execution/
│   ├── skill-executor.ts
│   ├── skill-matcher.ts
│   ├── skill-context-builder.ts
│   └── skill-result-validator.ts
├── permissions/
│   ├── skill-permissions.ts
│   └── skill-access-policy.ts
├── templates/
│   └── skill-template.ts
└── definitions/
    ├── universal/
    │   ├── code-review/
    │   ├── debugging/
    │   ├── refactoring/
    │   ├── security-review/
    │   ├── test-generation/
    │   └── documentation/
    ├── languages/
    │   ├── java/
    │   ├── python/
    │   ├── javascript/
    │   ├── typescript/
    │   ├── csharp/
    │   ├── php/
    │   └── sql/
    └── frameworks/
        ├── spring-boot/
        ├── react/
        ├── nodejs/
        ├── django/
        ├── laravel/
        └── aspnet-core/
```

A skill definition can contain:

``` text
code-review/
├── skill.json
├── instructions.md
├── input.schema.json
├── output.schema.json
├── permissions.json
└── examples/
```

A skill defines its purpose, inputs, instructions, tools, permissions
and output format. The skill engine validates and executes it.

## 12. AI Agent Engine

**Location:** `packages/agent-engine/`

``` text
agent-engine/
├── registry/
│   ├── agent-registry.ts
│   └── agent-loader.ts
├── orchestration/
│   ├── agent-orchestrator.ts
│   ├── agent-selector.ts
│   ├── task-distributor.ts
│   └── agent-coordinator.ts
├── execution/
│   ├── agent-executor.ts
│   ├── agent-state.ts
│   ├── agent-memory.ts
│   └── agent-result.ts
├── collaboration/
│   ├── multi-agent-manager.ts
│   └── result-merger.ts
└── definitions/
    ├── planner/
    ├── architect/
    ├── code-generator/
    ├── debugger/
    ├── reviewer/
    ├── tester/
    ├── security/
    ├── database/
    └── documentation/
```

Agent responsibilities:

  Agent            Responsibility
  ---------------- -----------------------------------
  Planner          Breaks requests into tasks
  Architect        Analyzes system design
  Code Generator   Produces source code
  Debugger         Investigates errors
  Reviewer         Reviews code quality
  Tester           Generates and executes tests
  Security         Reviews vulnerabilities
  Database         Handles database and SQL analysis
  Documentation    Produces technical documentation

Agents are task roles, not separate providers. All agents share the same
model policy, context controls and permission system.

## 13. Workflow Engine

**Location:** `packages/workflow-engine/`

``` text
workflow-engine/
├── definitions/
│   ├── workflow-definition.ts
│   ├── workflow-schema.ts
│   └── workflow-validator.ts
├── execution/
│   ├── workflow-executor.ts
│   ├── workflow-scheduler.ts
│   ├── workflow-state.ts
│   ├── step-executor.ts
│   └── retry-manager.ts
├── steps/
│   ├── ai-step.ts
│   ├── skill-step.ts
│   ├── agent-step.ts
│   ├── tool-step.ts
│   ├── condition-step.ts
│   ├── approval-step.ts
│   └── validation-step.ts
├── monitoring/
│   ├── workflow-logger.ts
│   ├── workflow-metrics.ts
│   └── workflow-history.ts
└── templates/
    ├── code-review/
    ├── bug-fixing/
    ├── feature-development/
    ├── test-generation/
    └── project-analysis/
```

Example bug-fixing workflow:

``` text
Start
  -> Analyze error
  -> Identify language
  -> Retrieve project context
  -> Debugger agent
  -> Generate fix
  -> Approval if required
  -> Apply fix
  -> Run tests
  -> Review changes
  -> Complete
```

Workflows must support bounded retries, timeouts, resumable state, audit
logs and human approval for sensitive actions.

## 14. MCP Engine

**Location:** `packages/mcp-engine/`

``` text
mcp-engine/
├── client/
│   ├── mcp-client.ts
│   └── connection-manager.ts
├── registry/
│   ├── server-registry.ts
│   ├── tool-registry.ts
│   └── resource-registry.ts
├── discovery/
│   ├── tool-discovery.ts
│   └── resource-discovery.ts
├── execution/
│   ├── tool-executor.ts
│   ├── execution-validator.ts
│   └── timeout-manager.ts
├── permissions/
│   ├── tool-permissions.ts
│   ├── approval-manager.ts
│   └── access-policy.ts
├── audit/
│   └── tool-audit.ts
└── adapters/
    ├── github/
    ├── filesystem/
    ├── terminal/
    ├── database/
    └── documentation/
```

MCP enables controlled access to external tools. Distinguish read
operations from write operations. Require authorization and, where
appropriate, explicit confirmation for destructive actions.

## 15. Memory Engine

**Location:** `packages/memory-engine/`

``` text
memory-engine/
├── storage/
│   ├── memory-repository.ts
│   └── memory-index.ts
├── management/
│   ├── memory-manager.ts
│   ├── memory-creator.ts
│   ├── memory-updater.ts
│   └── memory-expiration.ts
├── retrieval/
│   ├── memory-retriever.ts
│   ├── relevance-ranker.ts
│   └── memory-context.ts
└── policies/
    ├── retention-policy.ts
    ├── privacy-policy.ts
    └── secret-filter.ts
```

Memory categories:

-   User preferences.
-   Project architecture and conventions.
-   Relevant conversation context.
-   Task progress and history.

Memory must be isolated by user and project. Do not store passwords, API
keys, tokens or other secrets.

## 16. Local Agent

**Location:** `agent/src/`

``` text
agent/src/
├── index.ts
├── connection/
│   ├── agent-server.ts
│   ├── websocket-manager.ts
│   ├── authentication.ts
│   └── heartbeat.ts
├── workspace/
│   ├── workspace-manager.ts
│   ├── project-scanner.ts
│   ├── file-watcher.ts
│   └── workspace-context.ts
├── filesystem/
│   ├── file-reader.ts
│   ├── file-writer.ts
│   ├── directory-manager.ts
│   └── path-validator.ts
├── terminal/
│   ├── command-executor.ts
│   ├── command-allowlist.ts
│   └── process-manager.ts
├── git/
│   ├── git-service.ts
│   ├── diff-service.ts
│   └── branch-service.ts
├── build/
│   ├── build-manager.ts
│   └── build-detector.ts
├── testing/
│   ├── test-manager.ts
│   └── test-result-parser.ts
├── sandbox/
│   ├── execution-policy.ts
│   ├── resource-limits.ts
│   └── isolation-manager.ts
└── logging/
    └── agent-logger.ts
```

Local Agent security requirements:

-   Restrict file access to authorized workspace paths.
-   Do not expose unrestricted shell access to AI agents.
-   Validate commands before execution.
-   Require confirmation for destructive operations.
-   Exclude `.env`, credentials, private keys and certificates from
    ordinary AI context.
-   Log tool and command execution.
-   Apply timeouts and resource limits.
-   Keep local agent authentication separate from provider API
    credentials.

## 17. Web Application features

**Location:** `apps/web/src/features/`

  Feature folder        Main screens / capabilities
  --------------------- ------------------------------------------
  `authentication/`     Login, session, account
  `dashboard/`          Overview, activity, recent projects
  `projects/`           Project list, explorer, analysis
  `ai-chat/`            General and project-aware chat
  `code-generation/`    Generate and modify code
  `code-explanation/`   Explain selected code
  `code-review/`        File and project review
  `debugging/`          Error analysis and fix suggestions
  `refactoring/`        Refactor proposals and changes
  `test-generation/`    Unit and integration tests
  `project-analysis/`   Architecture and dependency reports
  `code-translation/`   Convert code between languages
  `rag-knowledge/`      Developer knowledge search
  `skills/`             Browse and execute published skills
  `agents/`             Start and monitor agents
  `workflows/`          Run and inspect workflows
  `memory/`             Memory controls and relevant context
  `mcp/`                Available tools and connection status
  `github/`             Repositories, branches and pull requests
  `admin/`              Platform configuration and management

The Web App is a client of the shared backend. It must not implement a
separate AI orchestration engine.

## 18. VS Code Extension

**Location:** `apps/vscode-extension/src/`

Suggested commands:

  Command                      Function
  ---------------------------- -------------------------------------
  Codevia: Chat                Open AI chat
  Codevia: Explain Selection   Explain selected code
  Codevia: Generate Code       Generate source code
  Codevia: Modify Code         Modify selected source
  Codevia: Fix Errors          Analyze and fix diagnostics
  Codevia: Review File         Review current file
  Codevia: Review Workspace    Review workspace
  Codevia: Generate Tests      Generate tests
  Codevia: Analyze Project     Analyze project architecture
  Codevia: Ask Project         Ask questions about project context
  Codevia: Translate Code      Convert code to another language
  Codevia: Run Workflow        Execute an approved workflow

The extension handles editor-specific interactions, selections,
diagnostics and edits. The shared server handles AI orchestration, model
routing, RAG, skills, memory and workflows.

## 19. Admin Dashboard

**Location:** `apps/web/src/features/admin/`

``` text
admin/
├── dashboard/
│   ├── overview.tsx
│   ├── platform-health.tsx
│   └── activity.tsx
├── users/
│   ├── users-list.tsx
│   ├── user-details.tsx
│   └── roles.tsx
├── providers/
│   ├── provider-list.tsx
│   ├── provider-config.tsx
│   └── provider-health.tsx
├── models/
│   ├── model-catalog.tsx
│   ├── approved-models.tsx
│   ├── model-policy.tsx
│   └── model-quotas.tsx
├── rag/
│   ├── sources.tsx
│   ├── collections.tsx
│   ├── documents.tsx
│   ├── indexing-jobs.tsx
│   └── retrieval-logs.tsx
├── skills/
│   ├── skill-list.tsx
│   ├── skill-editor.tsx
│   ├── skill-versions.tsx
│   └── skill-permissions.tsx
├── mcp/
│   ├── servers.tsx
│   ├── tools.tsx
│   └── permissions.tsx
├── agents/
│   ├── agent-list.tsx
│   └── agent-config.tsx
├── workflows/
│   ├── workflow-list.tsx
│   ├── workflow-editor.tsx
│   └── workflow-runs.tsx
├── memory/
│   ├── memory-policy.tsx
│   └── retention-config.tsx
├── security/
│   ├── permissions.tsx
│   ├── audit-logs.tsx
│   └── security-events.tsx
└── monitoring/
    ├── usage.tsx
    ├── performance.tsx
    ├── errors.tsx
    └── quota-monitor.tsx
```

Admin access must be enforced by backend authorization. Hiding an admin
screen is not sufficient.

## 20. Database domains

**Location:** `prisma/schema.prisma`

  -----------------------------------------------------------------------
  Domain                              Suggested tables
  ----------------------------------- -----------------------------------
  Users and authentication            `User`, `Session`, `OAuthAccount`,
                                      `Role`, `Permission`

  Projects                            `Project`, `ProjectMember`,
                                      `ProjectFile`, `ProjectIndex`

  Conversations                       `Conversation`, `Message`,
                                      `MessageAttachment`

  AI providers                        `AIProvider`, `AIModel`,
                                      `ModelPolicy`, `ModelUsage`

  RAG                                 `RAGSource`, `RAGCollection`,
                                      `RAGDocument`, `RAGChunk`,
                                      `RAGIndexJob`

  Skills                              `Skill`, `SkillVersion`,
                                      `SkillPermission`, `SkillExecution`

  MCP                                 `MCPServer`, `MCPTool`,
                                      `MCPPermission`, `MCPExecutionLog`

  Agents                              `Agent`, `AgentRun`, `AgentTask`,
                                      `AgentExecution`

  Workflows                           `Workflow`, `WorkflowStep`,
                                      `WorkflowRun`, `WorkflowRunStep`

  Memory                              `Memory`, `MemoryPolicy`,
                                      `MemoryAccessLog`

  Local Agent                         `LocalAgent`, `AgentConnection`,
                                      `AgentCommandLog`

  Security                            `AuditLog`, `SecurityEvent`,
                                      `RateLimit`

  Monitoring                          `UsageRecord`, `ProviderHealth`,
                                      `SystemMetric`
  -----------------------------------------------------------------------

Use PostgreSQL for relational data and pgvector for embeddings. Add
tables incrementally with migrations, foreign keys, indexes and
appropriate access controls. Do not create every table before its
feature is implemented.

## 21. API structure

**Location:** `src/server/api/`

Example logical endpoints:

  Feature             Example endpoints
  ------------------- ---------------------------------------------------------
  Authentication      `/api/auth/login`, `/api/auth/session`
  Projects            `/api/projects`, `/api/projects/:id`
  AI                  `/api/ai/chat`, `/api/ai/generate`, `/api/ai/review`
  Code Intelligence   `/api/code/analyze`, `/api/code/diagnostics`
  Models              `/api/models`, `/api/models/available`
  RAG                 `/api/rag/search`, `/api/admin/rag/sources`
  Skills              `/api/skills`, `/api/admin/skills`
  Agents              `/api/agents`, `/api/agents/:id/run`
  Workflows           `/api/workflows`, `/api/workflows/:id/run`
  MCP                 `/api/mcp/tools`, `/api/mcp/tools/:id/execute`
  Memory              `/api/memory/search`, `/api/memory`
  GitHub              `/api/github/repositories`, `/api/github/pull-requests`
  Local Agent         `/api/agent/connect`, `/api/agent/status`
  Admin               `/api/admin/users`, `/api/admin/monitoring`

These are logical examples, not a finalized API contract. Define
consistent schemas, validation, authentication, authorization, rate
limiting and error responses.

## 22. Testing structure

**Location:** `tests/`

``` text
tests/
├── unit/
│   ├── ai-core/
│   ├── model-router/
│   ├── project-intelligence/
│   ├── rag-engine/
│   ├── skills-engine/
│   ├── agent-engine/
│   └── workflow-engine/
├── languages/
│   ├── java/
│   ├── javascript/
│   ├── typescript/
│   ├── python/
│   ├── csharp/
│   ├── php/
│   └── sql/
├── integration/
│   ├── web-api/
│   ├── vscode-api/
│   ├── provider-routing/
│   ├── rag-retrieval/
│   └── local-agent/
├── security/
│   ├── authentication.test.ts
│   ├── authorization.test.ts
│   ├── rag-admin-only.test.ts
│   ├── model-policy.test.ts
│   ├── secret-filter.test.ts
│   └── tool-permissions.test.ts
└── e2e/
    ├── developer-workflow.test.ts
    ├── project-analysis.test.ts
    └── multi-language-project.test.ts
```

Important tests:

-   Every language adapter is tested independently.
-   Mixed-language project analysis works.
-   Web and VS Code use the same API and policy.
-   Unapproved and paid model requests are rejected.
-   Developers cannot create, update, delete or index RAG sources,
    including through direct API calls.
-   MCP and local-agent permissions are enforced.
-   Project and user data are isolated.

## 23. Documentation structure

**Location:** `docs/`

``` text
docs/
├── architecture/
│   ├── system-overview.md
│   ├── ai-core.md
│   ├── code-intelligence.md
│   ├── language-adapters.md
│   └── project-intelligence.md
├── api/
│   ├── api-overview.md
│   └── endpoint-contracts.md
├── database/
│   ├── schema-overview.md
│   └── migration-guidelines.md
├── languages/
│   ├── supported-languages.md
│   └── adding-a-language.md
├── ai-model-policy/
│   └── strict-free-only.md
├── rag/
│   ├── ingestion.md
│   └── admin-permissions.md
├── skills/
│   └── skill-authoring.md
├── mcp/
│   └── tool-security.md
├── agents/
│   └── agent-guidelines.md
├── workflows/
│   └── workflow-authoring.md
├── security/
│   ├── threat-model.md
│   └── authorization.md
├── deployment/
│   ├── netlify.md
│   └── supabase.md
└── development-guidelines/
    ├── coding-standards.md
    ├── testing-standards.md
    └── migration-guidelines.md
```

## 24. Implementation roadmap

### Phase 1 -- Foundation

**Status:** Partial; core request/provider contracts, model gating, daily
request/token/embedding quotas and provider health/usage records exist. Dynamic
model catalog discovery and capability verification remain.

-   Define shared types and API contracts.
-   Establish authentication and RBAC.
-   Separate AI orchestration from language-specific logic.
-   Implement provider adapters and approved-model registry.
-   Establish strict free-only routing.
-   Create the language adapter contract and registry.

**Deliverable:** Existing Codevia capabilities use a shared backend and
language-independent AI core.

### Phase 2 -- Initial language support

**Status:** Partial; adapters are registered for the target technologies,
but the current implementations are heuristic and do not provide the full
parser/LSP/compiler coverage described above.

-   Implement Java, JavaScript, TypeScript and Python adapters.
-   Add Node.js and React framework/runtime capabilities.
-   Add C#, PHP and SQL adapters.
-   Implement project and framework detection.

**Deliverable:** The platform can detect and analyze all nine target
technologies.

### Phase 3 -- Universal developer features

**Status:** Partial; shared backend operations exist, but the complete feature
set and Web/VS Code parity have not been verified end to end.

-   AI chat and project context.
-   Code generation and explanation.
-   Code review and debugging.
-   Refactoring and test generation.
-   Project-level and multi-file analysis.

**Deliverable:** Common AI developer features work across the initial
language set.

### Phase 4 -- RAG and Skills

**Status:** Partial; basic RAG, persistent skill registration, schema-validated
execution and initial language/framework catalogs exist. Maintained libraries,
richer schema support and full permissions/version administration remain.

-   Admin-only knowledge management.
-   URL and GitHub ingestion.
-   Parsing, chunking and indexing.
-   Retrieval, citations and hybrid search.
-   Universal, language and framework skills.

**Deliverable:** Web and VS Code can retrieve the same approved
knowledge.

### Phase 5 -- MCP and Local Agent

**Status:** Partial; local-agent safeguards and protocol-backed, persistent MCP
server/tool management, policy controls and execution records exist. Complete
tool integrations and DNS-pinned outbound transport remain.

-   Shared MCP registry.
-   Filesystem and Git integrations.
-   Controlled terminal execution.
-   Build/test execution.
-   Permission and audit management.

**Deliverable:** Developers can use approved tools safely.

### Phase 6 -- Agents, Memory and Workflows

**Status:** Partial; memory and persisted workflow runs support bounded analysis,
condition and validation steps. Multi-role agents run sequentially with
persisted tasks and bounded handoff context; broader coordination and complete
workflow execution remain.

-   Planner, debugger, reviewer and testing agents.
-   Shared memory.
-   Multi-step workflow execution.
-   Human approval and execution history.

**Deliverable:** Codevia can coordinate bounded multi-step development
tasks.

### Phase 7 -- Advanced code intelligence

**Status:** Partial; translation, search and migration planning exist, but
semantic project-wide analysis and maintained vulnerability intelligence
remain.

-   Cross-language code search.
-   Dependency and vulnerability analysis.
-   Architecture analysis.
-   Code translation and framework migration.

**Deliverable:** Codevia can reason about relationships across larger,
mixed-language projects.

### Phase 8 -- Production readiness

**Status:** Incomplete release gate; application quotas, usage/provider-health
records, monitoring metrics, deployment smoke checks and backup/restore
verification scripts exist. Automated operations and a successful authorized
staging restore remain unverified.

-   Automated tests and security checks.
-   Monitoring and quotas.
-   Error handling and observability.
-   Backup and recovery.
-   Deployment verification.

**Deliverable:** A maintainable, secure and extensible platform.

## 25. Engineering guidelines

  Area                Required guideline
  ------------------- -------------------------------------------------------
  Architecture        Keep AI orchestration independent of languages
  Language support    Add capabilities through adapters
  Framework support   Reuse language adapters
  API                 Web and VS Code use shared API contracts
  AI providers        Keep credentials server-side
  Model policy        Enforce strict free-only policy server-side
  RAG                 Admin write access; developer read-only retrieval
  Skills              Version and permission-control definitions
  MCP                 Authorize and audit tool execution
  Agents              Share model, context and permission policies
  Memory              Isolate by user/project and filter secrets
  Workflows           Validate steps and bound execution
  Local execution     Restrict workspace and command access
  Database            Use version-controlled migrations
  Testing             Test adapters independently and end-to-end
  Deployment          Preserve existing Netlify and Supabase infrastructure

## 26. Adding a new language in the future

For example, adding Go should require a new adapter, optional framework
adapter, skills and tests:

``` text
packages/
├── language-adapters/
│   └── go/
│       ├── index.ts
│       ├── go.adapter.ts
│       ├── go.parser.ts
│       ├── go.symbols.ts
│       ├── go.diagnostics.ts
│       ├── go.dependencies.ts
│       ├── go.testing.ts
│       └── go.config.ts
├── framework-adapters/
│   └── go/
│       └── gin/
└── skills/
    └── definitions/
        └── languages/
            └── go/
```

Then register Go and add adapter tests. The AI orchestration, model
router, agents, workflows, MCP, memory, RAG retrieval, Web API and VS
Code API should remain unchanged.

## 27. Acceptance checklist

The checklist is a release gate. Checked items have direct implementation
evidence; unchecked items remain mandatory and incomplete or unverified.

-   [x] Existing Java features continue to work.
-   [x] All nine initial technologies can be detected.
-   [x] New language adapters can be registered without modifying AI
    orchestration.
-   [x] React and Node.js reuse JavaScript/TypeScript intelligence where
    appropriate.
-   [x] Web and VS Code use the same backend and model policy.
-   [x] Provider keys are never exposed to clients.
-   [x] Unapproved and paid models are blocked.
-   [x] RAG source management is admin-only.
-   [x] Developer project data is isolated by authorization.
-   [ ] Skills include the required universal, language and framework
    libraries, schema-validated execution and complete permission management.
-   [ ] MCP has protocol-backed server/tool registration, real dispatch,
    authorization and durable execution audit.
-   [x] Shared tool permissions and local execution restrictions are enforced.
-   [ ] Local execution commands and permission decisions are stored in
    agent jobs and security audit records.
-   [x] Planner, debugger, reviewer and testing agent roles share one
    model path and persisted run model; multi-agent coordination remains.
-   [ ] Cross-language code search and framework migration planning meet the
    full semantic and transformation requirements.
-   [ ] Monitoring, usage quotas and health surfaces are complete.
-   [ ] Backup/recovery runbooks and deployment verification are complete.
-   [ ] Unit and integration tests cover each language adapter's required
    parsing, diagnostics, dependency and build/test behavior.
-   [ ] End-to-end Web and VS Code parity is verified for every shared feature.

## 28. Final recommendation

Implement the architecture incrementally. Start with the shared types,
AI core, provider policy, code-intelligence interfaces and language
adapter registry. Move the existing Java functionality behind the Java
adapter without changing its behavior. Then add the remaining initial
technologies.

Do not reorganize the entire repository or create empty modules just to
match this diagram. Introduce each module when its implementation and
tests are ready. Preserve the existing Web App, VS Code extension,
Netlify Functions and Supabase infrastructure unless a concrete
technical reason requires a change.
