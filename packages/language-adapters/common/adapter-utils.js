/** Small shared helpers so every adapter implements detection identically. */
export function detectByExtension(path, extensions) {
    const lower = path.toLowerCase();
    return extensions.some((extension) => lower.endsWith(extension));
}
export function symbolsFromPattern(content, pattern, kind) {
    const symbols = [];
    let match;
    const regex = new RegExp(pattern.source, pattern.flags);
    while ((match = regex.exec(content)) !== null) {
        const name = (match[1] || match[2] || "").trim();
        if (!name)
            continue;
        symbols.push({
            name,
            kind,
            line: content.slice(0, match.index).split("\n").length,
        });
    }
    return symbols.slice(0, 200);
}
export function jsonDependencies(content) {
    try {
        const parsed = JSON.parse(content);
        const collect = (section, kind) => typeof section === "object" && section !== null
            ? Object.entries(section).map(([name, version]) => ({ name, version, kind }))
            : [];
        return [
            ...collect(parsed["dependencies"], "runtime"),
            ...collect(parsed["devDependencies"], "development"),
        ];
    }
    catch {
        return [];
    }
}
