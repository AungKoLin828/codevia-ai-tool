import path from "node:path";
import type {
  ExtractedSymbol,
  LanguageAdapter,
  LanguageBuildCommands,
  LanguageDependency,
} from "../common/language-adapter.interface.js";

/**
 * JavaScript adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class JavaScriptAdapter implements LanguageAdapter {
  readonly language = "javascript" as const;

  readonly fileHints = [
  { extension: ".js", language: "javascript" },
  { extension: ".mjs", language: "javascript" },
  { extension: ".cjs", language: "javascript" },
  ] as const;

  readonly manifestFiles = ["package.json"];

  detect(path: string, _content: string): boolean {
    const lower = path.toLowerCase();
    return this.fileHints.some((hint) => lower.endsWith(hint.extension));
  }

  extractSymbols(content: string): ExtractedSymbol[] {
    const symbols: ExtractedSymbol[] = [];
    const pattern = /(?:^|\n)\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)|(?:^|\n)\s*(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?(?:function|\()/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      symbols.push({
        name: (match[1] || match[2] || "").trim(),
        kind: "function",
        line: content.slice(0, match.index).split("\n").length,
      });
    }
    return symbols.slice(0, 200);
  }

  parseDependencies(manifestPath: string, content: string) {
    const base = path.basename(manifestPath).toLowerCase();
    if (base === "package.json") {
      try {
        const pkg = JSON.parse(content) as Record<string, unknown>;
        const collect = (section: unknown): LanguageDependency[] =>
          typeof section === "object" && section !== null
            ? Object.entries(section as Record<string, string>).map(
                ([name, version]) => ({
                  name,
                  version,
                  kind: "runtime" as const,
                }),
              )
            : [];
        return [
          ...collect(pkg["dependencies"]),
          ...(collect(pkg["devDependencies"]) as LanguageDependency[]).map(
            (d) => ({ ...d, kind: "development" as const }),
          ),
        ];
      } catch {
        return [];
      }
    }
    return [];
  }

  buildCommands(manifestPath: string): LanguageBuildCommands {
    if (!manifestPath) return {};
    const base = path.basename(manifestPath).toLowerCase();
    if (base === "package.json") {
      return { build: ["npm run build"], test: ["npm test"] };
    }
    return {};
  }
}
