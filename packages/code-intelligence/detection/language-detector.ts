/**
 * Language detection built on the shared language-adapter registry.
 * Language-agnostic: adapters are looked up by file path and content,
 * never by hard-coded language branches in calling code.
 */
import type { SupportedLanguage } from "../../ai-core/types/ai-request.js";
import type { LanguageAdapter } from "../../language-adapters/common/language-adapter.interface.js";

export type DetectedLanguage = {
  language: SupportedLanguage;
  /** The adapter that matched, when a registered adapter recognizes the file. */
  adapter: LanguageAdapter | null;
};

/** Find the first registered adapter that detects this path/content. */
export function detectLanguage(
  path: string,
  content: string,
  adapters: readonly LanguageAdapter[],
): DetectedLanguage {
  for (const adapter of adapters) {
    try {
      if (adapter.detect(path, content)) {
        return { language: adapter.language, adapter };
      }
    } catch {
      // A failing adapter must not break detection for other languages.
    }
  }
  return { language: "unknown", adapter: null };
}

/** Classify a whole file set and return the distinct languages present. */
export function detectLanguagesInFiles(
  files: readonly { path: string; content: string }[],
  adapters: readonly LanguageAdapter[],
): Map<SupportedLanguage, number> {
  const counts = new Map<SupportedLanguage, number>();
  for (const file of files) {
    const { language } = detectLanguage(file.path, file.content, adapters);
    counts.set(language, (counts.get(language) ?? 0) + 1);
  }
  return counts;
}
