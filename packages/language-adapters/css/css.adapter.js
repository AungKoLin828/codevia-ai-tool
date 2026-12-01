import { symbolsFromPattern } from "../common/adapter-utils.js";
/**
 * CSS adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class CSSAdapter {
    language = "css";
    fileHints = [
        { extension: ".css", language: "css" },
        { extension: ".scss", language: "css" },
    ];
    manifestFiles = [];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        // Class and id selectors are the meaningful symbols in stylesheets.
        return symbolsFromPattern(content, /([.#][\w-]+)\s*\{/g, "other");
    }
    parseDependencies() {
        return [];
    }
    buildCommands(_manifestPath) {
        return {};
    }
}
