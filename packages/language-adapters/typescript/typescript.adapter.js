import path from "node:path";
/**
 * TypeScript adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class TypeScriptAdapter {
    language = "typescript";
    fileHints = [
        { extension: ".ts", language: "typescript" },
        { extension: ".tsx", language: "typescript" },
    ];
    manifestFiles = ["tsconfig.json"];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        const symbols = [];
        const pattern = /(?:^|\n)\s*(?:export\s+)?(?:interface|type)\s+(\w+)|(?:^|\n)\s*(?:export\s+)?(?:async\s+)?function\s+(\w+)/g;
        let match;
        while ((match = pattern.exec(content)) !== null) {
            const name = (match[1] || match[2] || "").trim();
            if (!name)
                continue;
            symbols.push({
                name,
                kind: match[1] ? "type" : "function",
                line: content.slice(0, match.index).split("\n").length,
            });
        }
        return symbols.slice(0, 200);
    }
    parseDependencies(_manifestPath, _content) {
        // Structural manifest parsing is added when this adapter gains a parser.
        return [];
    }
    buildCommands(manifestPath) {
        if (!manifestPath)
            return {};
        const base = path.basename(manifestPath).toLowerCase();
        if (base === "tsconfig.json") {
            return {};
        }
        return {};
    }
}
