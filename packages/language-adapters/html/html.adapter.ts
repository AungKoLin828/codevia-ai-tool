import path from "node:path";
import type {
  ExtractedSymbol,
  LanguageAdapter,
  LanguageBuildCommands,
  LanguageDependency,
} from "../common/language-adapter.interface.js";
import { symbolsFromPattern } from "../common/adapter-utils.js";

/**
 * HTML adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class HTMLAdapter implements LanguageAdapter {
  readonly language = "html" as const;

  readonly fileHints = [
  { extension: ".html", language: "html" },
  { extension: ".htm", language: "html" },
  ] as const;

  readonly manifestFiles = [];

  detect(path: string, _content: string): boolean {
    const lower = path.toLowerCase();
    return this.fileHints.some((hint) => lower.endsWith(hint.extension));
  }

  extractSymbols(content: string): ExtractedSymbol[] {
    // Report ids of elements so AI context can reference anchors.
    return symbolsFromPattern(content, /<\w+[^>]*\bid=["']([\w-]+)["']/g, "other");
  }
  parseDependencies(): LanguageDependency[] {
    return [];
  }

  buildCommands(_manifestPath: string): LanguageBuildCommands {
    return {};
  }
}
