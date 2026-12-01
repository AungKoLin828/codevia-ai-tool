import type {
  ExtractedSymbol,
  LanguageAdapter,
  LanguageDependency,
} from "./language-adapter.interface.js";

/** Small shared helpers so every adapter implements detection identically. */
export function detectByExtension(
  path: string,
  extensions: readonly string[],
): boolean {
  const lower = path.toLowerCase();
  return extensions.some((extension) => lower.endsWith(extension));
}

export function symbolsFromPattern(
  content: string,
  pattern: RegExp,
  kind: ExtractedSymbol["kind"],
): ExtractedSymbol[] {
  const symbols: ExtractedSymbol[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(pattern.source, pattern.flags);
  while ((match = regex.exec(content)) !== null) {
    const name = (match[1] || match[2] || "").trim();
    if (!name) continue;
    symbols.push({
      name,
      kind,
      line: content.slice(0, match.index).split("\n").length,
    });
  }
  return symbols.slice(0, 200);
}

export function jsonDependencies(
  content: string,
): LanguageDependency[] {
  try {
    const parsed = JSON.parse(content) as Record<string, unknown>;
    const collect = (
      section: unknown,
      kind: LanguageDependency["kind"],
    ): LanguageDependency[] =>
      typeof section === "object" && section !== null
        ? Object.entries(section as Record<string, string>).map(
            ([name, version]) => ({ name, version, kind }),
          )
        : [];
    return [
      ...collect(parsed["dependencies"], "runtime"),
      ...collect(parsed["devDependencies"], "development"),
    ];
  } catch {
    return [];
  }
}

export type { LanguageAdapter };
