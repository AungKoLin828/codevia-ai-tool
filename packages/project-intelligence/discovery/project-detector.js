const HINTS = [
    { framework: "nextjs", manifests: ["package.json"], markers: [`"next"`] },
    { framework: "react", manifests: ["package.json"], markers: [`"react"`, `"react-dom"`] },
    { framework: "vue", manifests: ["package.json"], markers: [`"vue"`] },
    { framework: "angular", manifests: ["package.json"], markers: [`"@angular/core"`] },
    { framework: "svelte", manifests: ["package.json"], markers: [`"svelte"`] },
    { framework: "express", manifests: ["package.json"], markers: [`"express"`] },
    { framework: "nestjs", manifests: ["package.json"], markers: [`"@nestjs/core"`] },
    { framework: "django", manifests: ["requirements.txt", "pyproject.toml"], markers: ["django"] },
    { framework: "fastapi", manifests: ["requirements.txt", "pyproject.toml"], markers: ["fastapi"] },
    { framework: "flask", manifests: ["requirements.txt", "pyproject.toml"], markers: ["flask"] },
    { framework: "spring-boot", manifests: ["pom.xml", "build.gradle", "build.gradle.kts"], markers: ["spring-boot"] },
    { framework: "laravel", manifests: ["composer.json"], markers: [`"laravel/framework"`] },
    { framework: "symfony", manifests: ["composer.json"], markers: [`"symfony/`] },
    { framework: "aspnet-core", manifests: [".csproj"], markers: ["Microsoft.NET.Sdk.Web", "Microsoft.AspNetCore"] },
];
const NODE_RUNTIME_MARKERS = ["\"scripts\"", "\"dependencies\""];
/** Detect frameworks from a set of manifest files (path + content). */
export function detectFrameworks(manifests) {
    const found = [];
    const lowered = manifests.map((m) => ({
        path: m.path.toLowerCase(),
        content: m.content.toLowerCase(),
    }));
    for (const hint of HINTS) {
        const match = lowered.some((m) => hint.manifests.some((name) => name.startsWith("*") ? m.path.endsWith(name.slice(1)) : m.path.endsWith(name)) && hint.markers.some((marker) => m.content.includes(marker)));
        if (match)
            found.push(hint.framework);
    }
    return found;
}
export function detectRuntime(manifests) {
    const paths = manifests.map((m) => m.path.toLowerCase());
    if (paths.some((p) => p.endsWith("package.json")))
        return "node";
    if (paths.some((p) => p.endsWith("pom.xml") || p.endsWith("build.gradle") || p.endsWith("build.gradle.kts")))
        return "jvm";
    if (paths.some((p) => p.endsWith("requirements.txt") || p.endsWith("pyproject.toml") || p.endsWith("pipfile")))
        return "python";
    if (paths.some((p) => p.endsWith(".csproj")))
        return "dotnet";
    if (paths.some((p) => p.endsWith("composer.json")))
        return "php";
    return "unknown";
}
/** True when a package.json looks like a runnable Node service, not a library. */
export function looksLikeNodeService(content) {
    const lowered = content.toLowerCase();
    return NODE_RUNTIME_MARKERS.every((marker) => lowered.includes(marker));
}
