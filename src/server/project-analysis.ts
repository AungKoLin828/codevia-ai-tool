/**
 * Server project-analysis service: turns a validated project file
 * snapshot into a normalized project summary through the shared
 * project-intelligence engine (adapters + framework detection).
 */
import { analyzeProject, type ProjectSummary } from "../../packages/project-intelligence/index.js";
import { owner } from "./project-access.js";
import { prisma } from "./db.js";

export type AnalyzedFile = { path: string; content: string };

const MAX_FILES = 300;
const MAX_FILE_BYTES = 200 * 1024;

/** Validate a file snapshot from the client before analysis. */
export function validateAnalysisFiles(files: unknown): AnalyzedFile[] {
  if (!Array.isArray(files)) {
    throw new Error("A files array is required for project analysis");
  }
  if (files.length > MAX_FILES) {
    throw new Error(`Project analysis accepts at most ${MAX_FILES} files`);
  }
  return files.map((entry) => {
    if (!entry || typeof entry !== "object") {
      throw new Error("Each analyzed file must be an object with path and content");
    }
    const { path, content } = entry as { path?: unknown; content?: unknown };
    if (typeof path !== "string" || !path || path.length > 512) {
      throw new Error("Each analyzed file needs a valid path");
    }
    if (typeof content !== "string" || content.length > MAX_FILE_BYTES) {
      throw new Error("Each analyzed file needs string content of 200 KB or less");
    }
    return { path, content };
  });
}

/** Analyze an ad-hoc file snapshot (used by the VS Code extension). */
export function analyzeSnapshot(
  name: string,
  files: AnalyzedFile[],
): ProjectSummary {
  return analyzeProject(name || "workspace", files);
}

/** Analyze a stored project's artifacts for architecture reporting. */
export async function analyzeStoredProject(
  projectId: string,
  userId: string,
): Promise<ProjectSummary> {
  await owner(projectId, userId);
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true },
  });
  if (!project) throw new Error("Project not found");

  const artifacts = await prisma.artifact.findMany({
    where: { projectId, type: "CODE" },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { content: true },
  });

  const files: AnalyzedFile[] = [];
  for (const artifact of artifacts) {
    const content = artifact.content as unknown;
    if (Array.isArray(content)) {
      for (const item of content) {
        if (
          item &&
          typeof item === "object" &&
          typeof (item as { path?: unknown }).path === "string" &&
          typeof (item as { content?: unknown }).content === "string"
        ) {
          files.push({
            path: (item as { path: string }).path,
            content: (item as { content: string }).content.slice(0, MAX_FILE_BYTES),
          });
        }
      }
    }
    if (files.length >= MAX_FILES) break;
  }
  return analyzeProject(project.name, files.slice(0, MAX_FILES));
}
