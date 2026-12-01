import path from "node:path";
import type {
  ExtractedSymbol,
  LanguageAdapter,
  LanguageBuildCommands,
  LanguageDependency,
} from "../common/language-adapter.interface.js";

/**
 * C# adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class CAdapter implements LanguageAdapter {
  readonly language = "csharp" as const;

  readonly fileHints = [
  { extension: ".cs", language: "csharp" },
  ] as const;

  readonly manifestFiles = ["*.csproj"];

  detect(path: string, _content: string): boolean {
    const lower = path.toLowerCase();
    return this.fileHints.some((hint) => lower.endsWith(hint.extension));
  }

  extractSymbols(content: string): ExtractedSymbol[] {
    const symbols: ExtractedSymbol[] = [];
    const pattern = /(?:^|\n)\s*(?:public|private|protected|internal)?\s*(?:sealed|abstract|static|partial)?\s*(class|interface|enum|record)\s+(\w+)/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      const name = (match[2] || "").trim();
      if (!name) continue;
      const kind = match[1];
      symbols.push({
        name,
        kind: kind === "class" || kind === "record" ? "class" : kind === "interface" ? "interface" : "type",
        line: content.slice(0, match.index).split("\n").length,
      });
    }
    return symbols.slice(0, 200);
  }

  parseDependencies(_manifestPath: string, content: string): LanguageDependency[] {
    // Parse <PackageReference Include="X" Version="1.2.3"/> from .csproj files.
    const deps: LanguageDependency[] = [];
    const pattern = /<PackageReference\s+Include="([^"]+)"\s+Version="([^"]+)"/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(content)) !== null) {
      deps.push({ name: match[1], version: match[2], kind: "runtime" });
    }
    return deps.slice(0, 200);
  }

  buildCommands(manifestPath: string): LanguageBuildCommands {
    if (manifestPath.toLowerCase().endsWith(".csproj")) {
      return { build: ["dotnet build"], test: ["dotnet test"] };
    }
    return {};
  }
}
