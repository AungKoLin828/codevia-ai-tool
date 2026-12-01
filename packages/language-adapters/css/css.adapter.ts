import path from "node:path";
import type {
  ExtractedSymbol,
  LanguageAdapter,
  LanguageBuildCommands,
  LanguageDependency,
} from "../common/language-adapter.interface.js";
import { symbolsFromPattern } from "../common/adapter-utils.js";

/**
 * CSS adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class CSSAdapter implements LanguageAdapter {
  readonly language = "css" as const;

  readonly fileHints = [
  { extension: ".css", language: "css" },
  { extension: ".scss", language: "css" },
  ] as const;

  readonly manifestFiles = [];

  detect(path: string, _content: string): boolean {
    const lower = path.toLowerCase();
    return this.fileHints.some((hint) => lower.endsWith(hint.extension));
  }

  extractSymbols(content: string): ExtractedSymbol[] {
    // Class and id selectors are the meaningful symbols in stylesheets.
    return symbolsFromPattern(content, /([.#][\w-]+)\s*\{/g, "other");
  }
  parseDependencies(): LanguageDependency[] {
    return [];
  }

  buildCommands(_manifestPath: string): LanguageBuildCommands {
    return {};
  }
}
