import path from "node:path";
/**
 * PHP adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class PHPAdapter {
    language = "php";
    fileHints = [
        { extension: ".php", language: "php" },
    ];
    manifestFiles = ["composer.json"];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        const symbols = [];
        const pattern = /(?:^|\n)\s*(?:abstract\s+)?(?:class|interface|trait)\s+(\w+)|function\s+(\w+)\s*\(/g;
        let match;
        while ((match = pattern.exec(content)) !== null) {
            const name = (match[1] || match[2] || "").trim();
            if (!name)
                continue;
            symbols.push({
                name,
                kind: match[1] ? "class" : "function",
                line: content.slice(0, match.index).split("\n").length,
            });
        }
        return symbols.slice(0, 200);
    }
    parseDependencies(manifestPath, content) {
        if (path.basename(manifestPath).toLowerCase() !== "composer.json")
            return [];
        try {
            const parsed = JSON.parse(content);
            const collect = (section, kind) => typeof section === "object" && section !== null
                ? Object.entries(section).map(([name, version]) => ({
                    name,
                    version,
                    kind,
                }))
                : [];
            return [
                ...collect(parsed["require"], "runtime"),
                ...collect(parsed["require-dev"], "development"),
            ].slice(0, 200);
        }
        catch {
            return [];
        }
    }
    buildCommands(manifestPath) {
        if (path.basename(manifestPath).toLowerCase() === "composer.json") {
            return { build: ["composer install --no-interaction"], test: ["composer test"] };
        }
        return {};
    }
}
