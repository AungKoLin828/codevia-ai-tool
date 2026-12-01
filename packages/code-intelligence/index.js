/**
 * Universal code-intelligence entry point. Exposes language detection,
 * symbol extraction and dependency discovery through the adapter
 * registry so no consumer needs language-specific branches.
 */
export { detectLanguage, detectLanguagesInFiles } from "./detection/language-detector.js";
export { analyzeDependencyRisk, analyzeDependencyRiskWithOSV, } from "./dependencies/vulnerability-analyzer.js";
export { registerLanguageAdapter, languageAdapters, adapterForLanguage, } from "../language-adapters/common/language-registry.js";
export { crossLanguageSearch, semanticCrossLanguageSearch, migrationPlan, } from "./search-and-migration.js";
