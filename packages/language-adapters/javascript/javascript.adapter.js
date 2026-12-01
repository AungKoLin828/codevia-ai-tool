import path from "node:path";
/**
 * JavaScript adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class JavaScriptAdapter {
    language = "javascript";
    fileHints = [
        { extension: ".js", language: "javascript" },
        { extension: ".mjs", language: "javascript" },
        { extension: ".cjs", language: "javascript" },
    ];
    manifestFiles = ["package.json"];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        const symbols = [];
        const pattern = /(?:^|\n)\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)|(?:^|\n)\s*(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?(?:function|\()/g;
        let match;
        while ((match = pattern.exec(content)) !== null) {
            symbols.push({
                name: (match[1] || match[2] || "").trim(),
                kind: "function",
                line: content.slice(0, match.index).split("\n").length,
            });
        }
        return symbols.slice(0, 200);
    }
    parseDependencies(manifestPath, content) {
        const base = path.basename(manifestPath).toLowerCase();
        if (base === "package.json") {
            try {
                const pkg = JSON.parse(content);
                const collect = (section) => typeof section === "object" && section !== null
                    ? Object.entries(section).map(([name, version]) => ({
                        name,
                        version,
                        kind: "runtime",
                    }))
                    : [];
                return [
                    ...collect(pkg["dependencies"]),
                    ...collect(pkg["devDependencies"]).map((d) => ({ ...d, kind: "development" })),
                ];
            }
            catch {
                return [];
            }
        }
        return [];
    }
    buildCommands(manifestPath) {
        if (!manifestPath)
            return {};
        const base = path.basename(manifestPath).toLowerCase();
        if (base === "package.json") {
            return { build: ["npm run build"], test: ["npm test"] };
        }
        return {};
    }
}
