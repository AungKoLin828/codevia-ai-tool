/**
 * Framework and project-type detection. Framework adapters extend
 * language adapters: they add runtime/framework capability on top of the
 * detected language without duplicating parsers.
 */
export type DetectedFramework =
  | "react"
  | "nextjs"
  | "vue"
  | "angular"
  | "svelte"
  | "nodejs"
  | "express"
  | "nestjs"
  | "spring-boot"
  | "django"
  | "fastapi"
  | "flask"
  | "laravel"
  | "symfony"
  | "aspnet-core"
  | "unknown";

type FrameworkHint = {
  framework: DetectedFramework;
  /** Manifest files whose content signals this framework. */
  manifests: readonly string[];
  /** Substrings (lowercased) that confirm the framework in a manifest. */
  markers: readonly string[];
};

const HINTS: readonly FrameworkHint[] = [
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
  { framework: "symfony", manifests: ["composer.json"], markers: [`"symfony/` ] },
  { framework: "aspnet-core", manifests: [".csproj"], markers: ["Microsoft.NET.Sdk.Web", "Microsoft.AspNetCore"] },
];

const NODE_RUNTIME_MARKERS = ["\"scripts\"", "\"dependencies\""];

/** Detect frameworks from a set of manifest files (path + content). */
export function detectFrameworks(
  manifests: readonly { path: string; content: string }[],
): DetectedFramework[] {
  const found: DetectedFramework[] = [];
  const lowered = manifests.map((m) => ({
    path: m.path.toLowerCase(),
    content: m.content.toLowerCase(),
  }));
  for (const hint of HINTS) {
    const match = lowered.some(
      (m) =>
        hint.manifests.some((name) =>
          name.startsWith("*") ? m.path.endsWith(name.slice(1)) : m.path.endsWith(name),
        ) && hint.markers.some((marker) => m.content.includes(marker)),
    );
    if (match) found.push(hint.framework);
  }
  return found;
}

/** Detect the runtime category of a project (node, jvm, python, dotnet…). */
export type ProjectRuntime = "node" | "jvm" | "python" | "dotnet" | "php" | "unknown";

export function detectRuntime(
  manifests: readonly { path: string; content: string }[],
): ProjectRuntime {
  const paths = manifests.map((m) => m.path.toLowerCase());
  if (paths.some((p) => p.endsWith("package.json"))) return "node";
  if (paths.some((p) => p.endsWith("pom.xml") || p.endsWith("build.gradle") || p.endsWith("build.gradle.kts"))) return "jvm";
  if (paths.some((p) => p.endsWith("requirements.txt") || p.endsWith("pyproject.toml") || p.endsWith("pipfile"))) return "python";
  if (paths.some((p) => p.endsWith(".csproj"))) return "dotnet";
  if (paths.some((p) => p.endsWith("composer.json"))) return "php";
  return "unknown";
}

/** True when a package.json looks like a runnable Node service, not a library. */
export function looksLikeNodeService(content: string): boolean {
  const lowered = content.toLowerCase();
  return NODE_RUNTIME_MARKERS.every((marker) => lowered.includes(marker));
}
