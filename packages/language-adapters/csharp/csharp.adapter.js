/**
 * C# adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class CAdapter {
    language = "csharp";
    fileHints = [
        { extension: ".cs", language: "csharp" },
    ];
    manifestFiles = ["*.csproj"];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        const symbols = [];
        const pattern = /(?:^|\n)\s*(?:public|private|protected|internal)?\s*(?:sealed|abstract|static|partial)?\s*(class|interface|enum|record)\s+(\w+)/g;
        let match;
        while ((match = pattern.exec(content)) !== null) {
            const name = (match[2] || "").trim();
            if (!name)
                continue;
            const kind = match[1];
            symbols.push({
                name,
                kind: kind === "class" || kind === "record" ? "class" : kind === "interface" ? "interface" : "type",
                line: content.slice(0, match.index).split("\n").length,
            });
        }
        return symbols.slice(0, 200);
    }
    parseDependencies(_manifestPath, content) {
        // Parse <PackageReference Include="X" Version="1.2.3"/> from .csproj files.
        const deps = [];
        const pattern = /<PackageReference\s+Include="([^"]+)"\s+Version="([^"]+)"/g;
        let match;
        while ((match = pattern.exec(content)) !== null) {
            deps.push({ name: match[1], version: match[2], kind: "runtime" });
        }
        return deps.slice(0, 200);
    }
    buildCommands(manifestPath) {
        if (manifestPath.toLowerCase().endsWith(".csproj")) {
            return { build: ["dotnet build"], test: ["dotnet test"] };
        }
        return {};
    }
}
