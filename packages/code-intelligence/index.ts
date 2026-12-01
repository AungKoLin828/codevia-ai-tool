/**
 * Universal code-intelligence entry point. Exposes language detection,
 * symbol extraction and dependency discovery through the adapter
 * registry so no consumer needs language-specific branches.
 */
export { detectLanguage, detectLanguagesInFiles } from "./detection/language-detector.js";
export type { DetectedLanguage } from "./detection/language-detector.js";
export {
  analyzeDependencyRisk,
  analyzeDependencyRiskWithOSV,
  type DependencyRiskReport,
  type VulnerabilityFinding,
} from "./dependencies/vulnerability-analyzer.js";
export {
  registerLanguageAdapter,
  languageAdapters,
  adapterForLanguage,
} from "../language-adapters/common/language-registry.js";
export type {
  LanguageAdapter,
  ExtractedSymbol,
  LanguageDependency,
  LanguageBuildCommands,
} from "../language-adapters/common/language-adapter.interface.js";
export {
  crossLanguageSearch,
  semanticCrossLanguageSearch,
  migrationPlan,
  type CrossLanguageSearchResult,
  type SemanticSearchResult,
  type MigrationPlan,
} from "./search-and-migration.js";
