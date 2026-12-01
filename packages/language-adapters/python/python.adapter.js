import path from "node:path";
/**
 * Python adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class PythonAdapter {
    language = "python";
    fileHints = [
        { extension: ".py", language: "python" },
    ];
    manifestFiles = ["requirements.txt", "pyproject.toml", "Pipfile"];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        const symbols = [];
        const pattern = /(?:^|\n)\s*(?:class|def)\s+(\w+)/g;
        let match;
        while ((match = pattern.exec(content)) !== null) {
            const name = (match[1] || "").trim();
            if (!name)
                continue;
            symbols.push({
                name,
                kind: pattern.lastIndex && match[0].startsWith("class") ? "class" : "function",
                line: content.slice(0, match.index).split("\n").length,
            });
        }
        return symbols.slice(0, 200);
    }
    parseDependencies(manifestPath, content) {
        const base = path.basename(manifestPath).toLowerCase();
        if (base === "requirements.txt") {
            return content
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter((line) => line && !line.startsWith("#"))
                .map((line) => {
                const [name, version] = line.split(/[>=<]+/);
                return { name, version: version || undefined, kind: "runtime" };
            });
        }
        return [];
    }
    buildCommands(manifestPath) {
        if (!manifestPath)
            return {};
        const base = path.basename(manifestPath).toLowerCase();
        if (base === "requirements.txt" || base === "pyproject.toml" || base === "pipfile") {
            return { test: ["pytest"] };
        }
        return {};
    }
}
