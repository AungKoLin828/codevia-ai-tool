import { symbolsFromPattern } from "../common/adapter-utils.js";
/**
 * HTML adapter: detection, lightweight symbol extraction,
 * dependency parsing and build command suggestions. Registered in the
 * shared language registry; contains no AI orchestration logic.
 */
export class HTMLAdapter {
    language = "html";
    fileHints = [
        { extension: ".html", language: "html" },
        { extension: ".htm", language: "html" },
    ];
    manifestFiles = [];
    detect(path, _content) {
        const lower = path.toLowerCase();
        return this.fileHints.some((hint) => lower.endsWith(hint.extension));
    }
    extractSymbols(content) {
        // Report ids of elements so AI context can reference anchors.
        return symbolsFromPattern(content, /<\w+[^>]*\bid=["']([\w-]+)["']/g, "other");
    }
    parseDependencies() {
        return [];
    }
    buildCommands(_manifestPath) {
        return {};
    }
}
