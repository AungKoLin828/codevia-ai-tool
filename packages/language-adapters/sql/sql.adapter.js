/**
 * SQL adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class SQLAdapter {
    language = "sql";
    fileHints = [
        { extension: ".sql", language: "sql" },
    ];
    manifestFiles = [];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        const symbols = [];
        const pattern = /CREATE\s+(TABLE|VIEW|FUNCTION|PROCEDURE)\s+(?:IF\s+NOT\s+EXISTS\s+)?["`\[]?(\w+)/gi;
        let match;
        while ((match = pattern.exec(content)) !== null) {
            const name = (match[2] || "").trim();
            if (!name)
                continue;
            const kind = match[1]?.toUpperCase();
            symbols.push({
                name,
                kind: kind === "TABLE" ? "class" : kind === "VIEW" ? "type" : "function",
                line: content.slice(0, match.index).split("\n").length,
            });
        }
        return symbols.slice(0, 200);
    }
    parseDependencies() {
        return [];
    }
    buildCommands(_manifestPath) {
        // SQL has no universal build command; migrations are applied per-database.
        return {};
    }
}
