import path from "node:path";
import type {
  ExtractedSymbol,
  LanguageAdapter,
  LanguageBuildCommands,
  LanguageDependency,
} from "../common/language-adapter.interface.js";

/**
 * Python adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class PythonAdapter implements LanguageAdapter {
  readonly language = "python" as const;

  readonly fileHints = [
  { extension: ".py", language: "python" },
  ] as const;

  readonly manifestFiles = ["requirements.txt", "pyproject.toml", "Pipfile"];

  detect(path: string, _content: string): boolean {
    const lower = path.toLowerCase();
    return this.fileHints.some((hint) => lower.endsWith(hint.extension));
  }

  extractSymbols(content: string): ExtractedSymbol[] {
    const symbols: ExtractedSymbol[] = [];
    const pattern = /(?:^|\n)\s*(?:class|def)\s+(\w+)/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      const name = (match[1] || "").trim();
      if (!name) continue;
      symbols.push({
        name,
        kind: pattern.lastIndex && match[0].startsWith("class") ? "class" : "function",
        line: content.slice(0, match.index).split("\n").length,
      });
    }
    return symbols.slice(0, 200);
  }

  parseDependencies(manifestPath: string, content: string): LanguageDependency[] {
    const base = path.basename(manifestPath).toLowerCase();
    if (base === "requirements.txt") {
      return content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("#"))
        .map((line) => {
          const [name, version] = line.split(/[>=<]+/);
          return { name, version: version || undefined, kind: "runtime" as const };
        });
    }
    return [];
  }

  buildCommands(manifestPath: string): LanguageBuildCommands {
    if (!manifestPath) return {};
    const base = path.basename(manifestPath).toLowerCase();
    if (base === "requirements.txt" || base === "pyproject.toml" || base === "pipfile") {
      return { test: ["pytest"] };
    }
    return {};
  }
}
