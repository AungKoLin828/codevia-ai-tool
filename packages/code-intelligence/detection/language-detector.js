/** Find the first registered adapter that detects this path/content. */
export function detectLanguage(path, content, adapters) {
    for (const adapter of adapters) {
        try {
            if (adapter.detect(path, content)) {
                return { language: adapter.language, adapter };
            }
        }
        catch {
            // A failing adapter must not break detection for other languages.
        }
    }
    return { language: "unknown", adapter: null };
}
/** Classify a whole file set and return the distinct languages present. */
export function detectLanguagesInFiles(files, adapters) {
    const counts = new Map();
    for (const file of files) {
        const { language } = detectLanguage(file.path, file.content, adapters);
        counts.set(language, (counts.get(language) ?? 0) + 1);
    }
    return counts;
}
