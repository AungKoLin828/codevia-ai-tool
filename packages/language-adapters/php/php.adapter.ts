import path from "node:path";
import type {
  ExtractedSymbol,
  LanguageAdapter,
  LanguageBuildCommands,
  LanguageDependency,
} from "../common/language-adapter.interface.js";

/**
 * PHP adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class PHPAdapter implements LanguageAdapter {
  readonly language = "php" as const;

  readonly fileHints = [
  { extension: ".php", language: "php" },
  ] as const;

  readonly manifestFiles = ["composer.json"];

  detect(path: string, _content: string): boolean {
    const lower = path.toLowerCase();
    return this.fileHints.some((hint) => lower.endsWith(hint.extension));
  }

  extractSymbols(content: string): ExtractedSymbol[] {
    const symbols: ExtractedSymbol[] = [];
    const pattern = /(?:^|\n)\s*(?:abstract\s+)?(?:class|interface|trait)\s+(\w+)|function\s+(\w+)\s*\(/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      const name = (match[1] || match[2] || "").trim();
      if (!name) continue;
      symbols.push({
        name,
        kind: match[1] ? "class" : "function",
        line: content.slice(0, match.index).split("\n").length,
      });
    }
    return symbols.slice(0, 200);
  }

  parseDependencies(manifestPath: string, content: string): LanguageDependency[] {
    if (path.basename(manifestPath).toLowerCase() !== "composer.json") return [];
    try {
      const parsed = JSON.parse(content) as Record<string, unknown>;
      const collect = (section: unknown, kind: LanguageDependency["kind"]): LanguageDependency[] =>
        typeof section === "object" && section !== null
          ? Object.entries(section as Record<string, string>).map(([name, version]) => ({
              name,
              version,
              kind,
            }))
          : [];
      return [
        ...collect(parsed["require"], "runtime"),
        ...collect(parsed["require-dev"], "development"),
      ].slice(0, 200);
    } catch {
      return [];
    }
  }

  buildCommands(manifestPath: string): LanguageBuildCommands {
    if (path.basename(manifestPath).toLowerCase() === "composer.json") {
      return { build: ["composer install --no-interaction"], test: ["composer test"] };
    }
    return {};
  }
}
