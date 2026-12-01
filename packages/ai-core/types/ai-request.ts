/**
 * Shared AI request/response contracts used by the orchestration core,
 * provider adapters and language adapters. Language-agnostic by design:
 * no module here may reference a specific programming language.
 */

/** High-level intent detected for an incoming AI request. */
export type AiTaskType =
  | "chat"
  | "generate"
  | "modify"
  | "review"
  | "explain"
  | "debug"
  | "refactor"
  | "test-generation"
  | "project-analysis"
  | "translation";

/** Identifiers of the languages the platform can reason about. */
export type SupportedLanguage =
  | "java"
  | "javascript"
  | "typescript"
  | "python"
  | "csharp"
  | "php"
  | "sql"
  | "html"
  | "css"
  | "json"
  | "markdown"
  | "text"
  | "unknown";

/** Conversation turn shape shared by all clients. */
export type ConversationMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

/** Normalized description of one source file in a project context. */
export type ProjectFileContext = {
  path: string;
  language: SupportedLanguage;
  sizeBytes: number;
  truncated: boolean;
  content?: string;
};

/** Input envelope handed to the orchestration core. */
export type AiRequest = {
  taskType: AiTaskType;
  messages: ConversationMessage[];
  projectId?: string;
  provider?: string;
  files?: ProjectFileContext[];
  instruction?: string;
};

/** Output envelope returned by the orchestration core. */
export type AiResponse = {
  ok: boolean;
  answer: string;
  taskType: AiTaskType;
  provider?: string;
  model?: string;
  citations?: Array<{
    id: string;
    sourceName: string;
    uri: string;
    excerpt: string;
  }>;
  error?: string;
};
