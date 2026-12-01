/**
 * Language adapter contract. Every supported language implements this
 * interface so the AI core never contains language-specific logic.
 * Adding a language means adding one adapter folder and registering it.
 */
import type { SupportedLanguage } from "../../ai-core/types/ai-request.js";

/** File extension → language mapping contributed by an adapter. */
export type LanguageFileHint = {
  readonly extension: string;
  readonly language: SupportedLanguage;
};

/** A symbol extracted from source (class, function, method, …). */
export type ExtractedSymbol = {
  name: string;
  kind:
    | "class"
    | "interface"
    | "function"
    | "method"
    | "variable"
    | "constant"
    | "type"
    | "other";
  line: number;
  endLine?: number;
};

/** Dependency declared by a project of this language. */
export type LanguageDependency = {
  name: string;
  version?: string;
  kind: "runtime" | "development" | "unknown";
};

/** Build/test command candidates for a project of this language. */
export type LanguageBuildCommands = {
  build?: string[];
  test?: string[];
};

/** The contract every language adapter must satisfy. */
export interface LanguageAdapter {
  /** Primary language identifier handled by this adapter. */
  readonly language: SupportedLanguage;

  /** File extensions this adapter recognizes. */
  readonly fileHints: readonly LanguageFileHint[];

  /** Well-known dependency manifests (pom.xml, package.json, …). */
  readonly manifestFiles: readonly string[];

  /** Return true when the given file content belongs to this language. */
  detect(path: string, content: string): boolean;

  /** Lightweight symbol extraction (regex/heuristic; no full AST needed). */
  extractSymbols(content: string): ExtractedSymbol[];

  /** Parse declared dependencies from a manifest's content. */
  parseDependencies(manifestPath: string, content: string): LanguageDependency[];

  /** Suggest build/test commands for this language. */
  buildCommands(manifestPath: string): LanguageBuildCommands;
}
