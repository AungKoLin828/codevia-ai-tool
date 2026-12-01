import { languageAdapters } from "../language-adapters/common/language-registry.js";

export type CrossLanguageSearchFile = {
  path: string;
  content: string;
  language?: string;
};

export type SemanticSearchResult = CrossLanguageSearchResult & {
  relation: "definition" | "reference" | "text";
  symbolKind?: string;
};

export type CrossLanguageSearchResult = {
  path: string;
  line: number;
  language: string;
  excerpt: string;
  match: string;
};

export function crossLanguageSearch(
  files: readonly CrossLanguageSearchFile[],
  query: string,
  limit = 100,
): CrossLanguageSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const needle = trimmed.toLowerCase();
  const results: CrossLanguageSearchResult[] = [];
  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    for (let index = 0; index < lines.length && results.length < limit; index++) {
      if (lines[index].toLowerCase().includes(needle)) {
        results.push({
          path: file.path,
          line: index + 1,
          language: file.language ?? "unknown",
          match: trimmed,
          excerpt: lines[index].trim().slice(0, 500),
        });
      }
    }
  }
  return results;
}

/** Search extracted declarations and their cross-file references before text matches. */
export function semanticCrossLanguageSearch(
  files: readonly CrossLanguageSearchFile[],
  query: string,
  limit = 100,
): SemanticSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  if (files.length > 400) throw new Error("Semantic search accepts at most 400 files");
  if (trimmed.length > 200) throw new Error("Search query must be 200 characters or fewer");
  const boundedLimit = Math.min(200, Math.max(1, Math.floor(limit)));
  const adapters = languageAdapters();
  const parsed = files.map((file) => {
    if (file.path.length > 512 || file.content.length > 200 * 1024) {
      throw new Error("Semantic search files exceed path or content limits");
    }
    const adapter = adapters.find((candidate) => candidate.detect(file.path, file.content));
    return {
      ...file,
      language: file.language ?? adapter?.language ?? "unknown",
      adapter,
      lines: file.content.split(/\r?\n/),
    };
  });
  const matchingSymbols = parsed.flatMap((file) =>
    file.adapter
      ? file.adapter
          .extractSymbols(file.content)
          .filter((symbol) => symbol.name.toLowerCase().includes(trimmed.toLowerCase()))
          .map((symbol) => ({ file, symbol }))
      : [],
  );
  const results: SemanticSearchResult[] = [];
  const seen = new Set<string>();
  const add = (result: SemanticSearchResult) => {
    const key = `${result.path}:${result.line}:${result.relation}:${result.symbolKind ?? ""}`;
    if (!seen.has(key) && results.length < boundedLimit) {
      seen.add(key);
      results.push(result);
    }
  };

  if (matchingSymbols.length) {
    for (const { file, symbol } of matchingSymbols) {
      const declarationLine = file.lines[symbol.line - 1] ?? "";
      add({
        path: file.path,
        line: symbol.line,
        language: file.language ?? "unknown",
        excerpt: declarationLine.trim().slice(0, 500),
        match: symbol.name,
        relation: "definition",
        symbolKind: symbol.kind,
      });
      const escaped = symbol.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const referencePattern = new RegExp(`(^|[^\\w$])(${escaped})(?=$|[^\\w$])`);
      for (const candidate of parsed) {
        for (let index = 0; index < candidate.lines.length && results.length < boundedLimit; index += 1) {
          if (candidate.path === file.path && index + 1 === symbol.line) continue;
          if (!referencePattern.test(candidate.lines[index])) continue;
          add({
            path: candidate.path,
            line: index + 1,
            language: candidate.language ?? "unknown",
            excerpt: candidate.lines[index].trim().slice(0, 500),
            match: symbol.name,
            relation: "reference",
            symbolKind: symbol.kind,
          });
        }
      }
    }
    return results;
  }

  for (const result of crossLanguageSearch(parsed, trimmed, boundedLimit)) {
    add({ ...result, relation: "text" });
  }
  return results;
}

export type MigrationPlan = {
  sourceLanguage: string;
  targetLanguage: string;
  framework: string;
  steps: string[];
  risks: string[];
  verification: string[];
};

export function migrationPlan(
  sourceLanguage: string,
  targetLanguage: string,
  framework = "none",
): MigrationPlan {
  const source = sourceLanguage.trim().toLowerCase();
  const target = targetLanguage.trim().toLowerCase();
  if (!source || !target) throw new Error("Source and target languages are required");
  return {
    sourceLanguage: source,
    targetLanguage: target,
    framework,
    steps: [
      `Inventory ${source} public APIs, dependencies and test coverage.`,
      `Create an isolated ${target} scaffold and shared behavior contracts.`,
      `Translate modules incrementally, preserving public behavior.`,
      `Replace dependencies with approved ${target} equivalents.`,
      "Run focused parity tests, integration tests and project analysis.",
      "Review generated diffs and retire the source implementation only after verification.",
    ],
    risks: [
      "Concurrency, runtime semantics and framework conventions may differ.",
      "Dependency capabilities and license terms may require manual verification.",
      "Large translations can expose partial behavior changes or lost edge cases.",
    ],
    verification: [
      "All existing tests pass in the target environment.",
      "API, database and file behavior match documented contracts.",
      "Dependency and secret scans have no unresolved critical findings.",
    ],
  };
}
