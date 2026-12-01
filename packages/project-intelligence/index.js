import { detectLanguage } from "../code-intelligence/detection/language-detector.js";
import { languageAdapters, adapterForLanguage, } from "../code-intelligence/index.js";
import { detectFrameworks, detectRuntime, } from "./discovery/project-detector.js";
/** Files whose whole content should not be summarized as code. */
const MANIFEST_BASENAMES = new Set([
    "package.json",
    "package-lock.json",
    "composer.json",
    "pom.xml",
    "tsconfig.json",
    "requirements.txt",
    "pyproject.toml",
    "pipfile",
]);
const MAX_SUMMARY_FILES = 400;
/**
 * Build a project summary from an already-bounded file snapshot.
 * Pure function: no filesystem, no AI calls.
 */
export function analyzeProject(name, files) {
    const adapters = languageAdapters();
    const languages = new Map();
    const dependencies = [];
    const addDependency = (dep, source) => {
        dependencies.push({ ...dep, source });
    };
    const buildCommands = new Set();
    const testCommands = new Set();
    const manifestsInspected = [];
    const summaries = [];
    for (const file of files.slice(0, MAX_SUMMARY_FILES)) {
        const base = file.path.split("/").pop()?.toLowerCase() ?? "";
        const isManifest = MANIFEST_BASENAMES.has(base) || base.endsWith(".csproj");
        // Manifest files may not match by extension; resolve the owning adapter
        // by manifest name first, then fall back to content/extension detection.
        const manifestAdapter = adapters.find((adapter) => adapter.manifestFiles.some((name) => (name.startsWith("*") ? base.endsWith(name.slice(1)) : base === name.toLowerCase()) ||
            (name === "pom.xml" && base === "pom.xml")));
        const detected = manifestAdapter
            ? { language: manifestAdapter.language, adapter: manifestAdapter }
            : detectLanguage(file.path, file.content, adapters);
        if (isManifest && detected.adapter) {
            manifestsInspected.push(file.path);
            for (const dep of detected.adapter.parseDependencies(file.path, file.content)) {
                addDependency(dep, file.path);
            }
            const commands = detected.adapter.buildCommands(file.path);
            commands.build?.forEach((command) => buildCommands.add(command));
            commands.test?.forEach((command) => testCommands.add(command));
            continue;
        }
        languages.set(detected.language, (languages.get(detected.language) ?? 0) + 1);
        const symbols = detected.adapter ? detected.adapter.extractSymbols(file.content) : [];
        summaries.push({
            path: file.path,
            language: detected.language,
            lineCount: file.content.split("\n").length,
            symbols,
        });
    }
    const manifests = files.filter((f) => MANIFEST_BASENAMES.has(f.path.split("/").pop()?.toLowerCase() ?? "") ||
        f.path.toLowerCase().endsWith(".csproj"));
    const frameworks = detectFrameworks(manifests);
    const runtime = detectRuntime(manifests);
    // Node projects always offer npm scripts even without dependencies detected.
    if (runtime === "node") {
        buildCommands.add("npm run build");
        testCommands.add("npm test");
    }
    return {
        name,
        fileCount: files.length,
        totalLines: summaries.reduce((sum, f) => sum + f.lineCount, 0),
        languages: Object.fromEntries(languages),
        frameworks,
        runtime,
        dependencies: dependencies.slice(0, 500),
        buildCommands: [...buildCommands],
        testCommands: [...testCommands],
        files: summaries,
        manifestsInspected,
    };
}
export { detectFrameworks, detectRuntime } from "./discovery/project-detector.js";
export { adapterForLanguage };
