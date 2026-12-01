import path from "node:path";
import { detectByExtension, symbolsFromPattern, } from "../common/adapter-utils.js";
const EXTENSIONS = [".java"];
const MANIFESTS = ["pom.xml", "build.gradle", "build.gradle.kts"];
/** Java adapter: detection, symbols, dependencies and build commands. */
export class JavaAdapter {
    language = "java";
    fileHints = [{ extension: ".java", language: "java" }];
    manifestFiles = MANIFESTS;
    detect(path) {
        return detectByExtension(path, EXTENSIONS);
    }
    extractSymbols(content) {
        return symbolsFromPattern(content, /(?:^|\n)\s*(?:public|private|protected)?\s*(?:final|abstract|static)?\s*(?:class|interface|enum)\s+(\w+)/g, "class");
    }
    parseDependencies(manifestPath, content) {
        const base = path.basename(manifestPath).toLowerCase();
        if (base === "build.gradle" || base === "build.gradle.kts") {
            // Gradle: implementation 'group:artifact:version' or "..." lines.
            const deps = [];
            const pattern = /(?:implementation|api|compile|testImplementation)\s+['"]([^:'"]+):([^:'"]+)(?::([^'"]+))?['"]/g;
            let match;
            while ((match = pattern.exec(content)) !== null) {
                deps.push({
                    name: `${match[1]}:${match[2]}`,
                    version: match[3] || undefined,
                    kind: match[0].startsWith("test") ? "development" : "runtime",
                });
            }
            return deps.slice(0, 200);
        }
        // pom.xml parsing needs XML; return empty rather than guessing.
        void content;
        return [];
    }
    buildCommands(manifestPath) {
        const base = path.basename(manifestPath).toLowerCase();
        if (base === "pom.xml")
            return { build: ["mvn -q package"], test: ["mvn test"] };
        if (base === "build.gradle" || base === "build.gradle.kts") {
            return { build: ["gradle build"], test: ["gradle test"] };
        }
        return {};
    }
}
