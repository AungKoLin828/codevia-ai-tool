import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import {
  api,
  getApiActivitySnapshot,
  subscribeToApiActivity,
  type AdminStats,
  type AdminUser,
  type ChatMessage,
  type AIProvider,
  type AIProviderInfo,
  type User,
} from "./api";
import { useProjectGeneration } from "./hooks/useProjectGeneration";
import { KnowledgeBasePanel } from "./features/knowledge-base/KnowledgeBasePanel";
import { AdminRagPanel } from "./features/admin/AdminRagPanel";

// Shared Codevia AI wordmark used by the landing page, guide, and dashboard.
function BrandWordmark() {
  return (
    <span className="brand-logo">
      <img src="/CodeviaAI.png" alt="Codevia AI" />
    </span>
  );
}

// Public instructions remain available even when no user session exists.
function UserGuide() {
  const steps = [
    {
      number: "01",
      title: "Sign in and create a chat",
      description:
        "Reading this guide is public. To save chat history, generate projects, or use knowledge features, sign in with GitHub, then select New chat.",
    },
    {
      number: "02",
      title: "Generate and review the project",
      description:
        "Everything runs from chat. Ask to generate a project to create the plan and code, or ask to modify or review the code. Project chat also answers questions and cites its knowledge sources.",
    },
    {
      number: "03",
      title: "Keep your chat history",
      description:
        "Every chat is listed in the Chat history sidebar while you are signed in. Rename, reopen, or delete a conversation at any time; signed-out visitors do not see any history.",
    },
    {
      number: "04",
      title: "Search project knowledge with RAG",
      description:
        "Open Knowledge Base in a chat to index saved project files, text documents, public HTTPS pages, or repositories available to your GitHub account. Project chat retrieves relevant passages and cites its sources.",
    },
  ];

  return (
    <main className="landing min-h-screen">
      <header className="landing-nav mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <a
          href="/"
          className="inline-flex items-center"
          aria-label="Codevia AI home"
        >
          <BrandWordmark />
        </a>
        <a
          href="/"
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-indigo-400 hover:text-white"
        >
          Back to home
        </a>
      </header>

      <section className="mx-auto max-w-4xl px-6 pb-20 pt-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
          Public user guide
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Get started with Codevia AI
        </h1>
        <p className="mt-5 max-w-3xl leading-7 text-slate-300">
          GitHub sign-in is required only when you use the app to create or
          manage projects, generate code, or access connected services.
        </p>

        <ol className="mt-10 space-y-4">
          {steps.map((step) => (
            <li key={step.number} className="glass rounded-2xl p-6 sm:p-7">
              <div className="flex items-start gap-4">
                <span className="rounded-lg border border-indigo-400/20 bg-indigo-400/10 px-2.5 py-1 font-mono text-sm font-semibold text-indigo-300">
                  {step.number}
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {step.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    {step.description}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <h2 className="font-semibold text-white">Keeping your work safe</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Keep credentials and secret files private. AI providers and API
            keys are configured in your account settings; your chats and
            generated code stay in your Codevia account.
          </p>
        </div>

        <a
          href="/"
          className="mt-8 inline-flex rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-500"
        >
          Go to Codevia AI
        </a>
      </section>
    </main>
  );
}

// Landing screen and GitHub sign-in entry point for unauthenticated visitors.
function Login() {
  const [signingIn, setSigningIn] = useState(false);
  function startGitHubLogin() {
    if (signingIn) return;
    setSigningIn(true);
    api.login();
  }

  const capabilities = [
    // Keep feature cards declarative so the landing-page copy stays in one place.
    {
      number: "01",
      title: "Plan the project",
      description:
        "Turn a product brief into requirements, architecture, database design, API design, and an implementation plan — all from chat.",
    },
    {
      number: "02",
      title: "Generate and keep the work",
      description:
        "Generate code with OpenRouter, OpenAI, or your own OpenAI-compatible provider and save the plans and files.",
    },
    {
      number: "03",
      title: "Review your code",
      description:
        "Ask for a code review in chat and get saved findings with severities and suggested fixes.",
    },
    {
      number: "04",
      title: "Ask with project knowledge",
      description:
        "Index your saved files, documents, public web pages, or GitHub repositories. Project chat retrieves relevant passages using embeddings and PostgreSQL full-text search, then cites the sources.",
    },
  ];

  const roadmap = [
    // Display shipped and planned workflow areas in their numbered roadmap order.
    ["01", "Chat-driven generation you can verify", "Available"],
    ["02", "AI code review from chat", "Available"],
    ["03", "More AI providers", "Available"],
    ["04", "Project knowledge base with citations", "Available"],
  ];

  return (
    <main className="landing min-h-screen overflow-hidden">
      <header className="landing-nav mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <a
          href="/"
          className="inline-flex items-center"
          aria-label="Codevia AI home"
        >
          <BrandWordmark />
        </a>
        <nav className="flex items-center gap-3" aria-label="Public navigation">
          <a
            href="/guide"
            className="px-2 py-2 text-sm font-medium text-slate-300 transition hover:text-white"
          >
            User guide
          </a>
          <button
            onClick={startGitHubLogin}
            disabled={signingIn}
            aria-busy={signingIn}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-indigo-400 hover:text-white disabled:cursor-wait disabled:opacity-75"
          >
            {signingIn && (
              <span className="api-loading-spinner" aria-hidden="true" />
            )}
            {signingIn ? "Connecting to GitHub..." : "Sign in with GitHub"}
          </button>
        </nav>
      </header>

      <section className="landing-hero mx-auto grid max-w-7xl items-center gap-14 px-6 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1.5 text-xs font-medium text-indigo-200">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
            FROM IDEA TO REVIEWABLE PROJECT
          </div>
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.08] tracking-tight text-white sm:text-6xl">
            Build with AI.
            <span className="landing-gradient block">
              Keep control of the code.
            </span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
            Codevia AI turns your project brief into a structured plan and
            generated code, keeps the artifacts in PostgreSQL, and is designed
            to bring your local development workflow into the loop.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={startGitHubLogin}
              disabled={signingIn}
              aria-busy={signingIn}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-75"
            >
              {signingIn ? (
                <>
                  <span className="api-loading-spinner" aria-hidden="true" />
                  Connecting to GitHub...
                </>
              ) : (
                <>
                  Continue with GitHub <span aria-hidden="true">→</span>
                </>
              )}
            </button>
            <a
              href="#how-it-works"
              className="rounded-xl border border-slate-700 px-6 py-3.5 text-center font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-900"
            >
              Explore the workflow
            </a>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">
            GitHub is used to sign in and optionally sync repositories. Your AI
            provider key stays on the server.
          </p>
        </div>

        <div
          className="glass landing-preview rounded-2xl p-5 shadow-2xl shadow-indigo-950/20 sm:p-6"
          aria-label="Example generated project workflow"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-500">PROJECT WORKSPACE</p>
              <p className="mt-1 font-semibold text-slate-100">taskboard-app</p>
            </div>
            <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">
              READY
            </span>
          </div>
          <div className="mt-5 space-y-2">
            {[
              ["✓", "Requirements", "Saved"],
              ["✓", "Architecture", "Saved"],
              ["✓", "Database & API design", "Saved"],
              ["✓", "Implementation plan", "Saved"],
              ["✓", "Generated code", "Saved"],
            ].map(([icon, title, status]) => (
              <div
                key={title}
                className="flex items-center gap-3 rounded-lg bg-slate-900/70 px-3 py-2.5"
              >
                <span className="text-emerald-400" aria-hidden="true">
                  {icon}
                </span>
                <span className="flex-1 text-sm text-slate-200">{title}</span>
                <span className="text-xs text-slate-500">{status}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-lg border border-slate-800 bg-slate-950/70 p-3 font-mono text-xs leading-6 text-slate-400">
            <div>
              <span className="text-indigo-300">src/</span>{" "}
              components/TaskBoard.tsx
            </div>
            <div>
              <span className="text-indigo-300">src/</span> api/tasks.ts
            </div>
            <div>
              <span className="text-indigo-300">prisma/</span> schema.prisma
            </div>
          </div>
          <p className="mt-4 text-center text-xs text-slate-500">
            Example workflow preview
          </p>
        </div>
      </section>

      <section
        id="how-it-works"
        className="mx-auto max-w-7xl scroll-mt-8 px-6 pb-20 pt-8"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
            A transparent workflow
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-white">
            One workspace, from brief to build.
          </h2>
          <p className="mt-3 leading-7 text-slate-400">
            See what Codevia AI does today and what is being connected next.
          </p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((item) => (
            <article key={item.number} className="glass rounded-2xl p-6">
              <span className="text-sm font-semibold text-indigo-300">
                {item.number}
              </span>
              <h3 className="mt-4 text-lg font-semibold text-white">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {item.description}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
              Product roadmap
            </p>
            <h2 className="mt-3 text-2xl font-bold text-white">
              Built in practical steps.
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              The roadmap is explicit so you can distinguish working features
              from what is still being developed.
            </p>
          </div>
          <ol className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900/40 px-5">
            {roadmap.map(([number, title, status]) => (
              <li key={number} className="flex items-center gap-4 py-4">
                <span className="font-mono text-xs text-slate-500">
                  {number}
                </span>
                <span className="flex-1 text-sm text-slate-200">{title}</span>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs ${status === "Available" ? "bg-emerald-400/10 text-emerald-300" : status === "In progress" ? "bg-amber-400/10 text-amber-300" : "bg-slate-800 text-slate-400"}`}
                >
                  {status}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="border-t border-slate-800/80">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Codevia AI · Your projects stay yours.{" "}
            <a
              href="/guide"
              className="ml-2 text-indigo-300 hover:text-indigo-200"
            >
              User guide
            </a>
          </span>
          <span>
            © {new Date().getFullYear()} Aung Ko Lin. All rights reserved.
          </span>
        </div>
      </footer>
    </main>
  );
}

// Authenticated project workspace, Local Agent controls, and GitHub tools.
/**
 * Detect which Codevia chat workflow a message asks for. All AI processes run
 * from chat: plain wording like "generate a todo app" or "review my code"
 * maps onto the matching backend operation. Developer operations (build, test,
 * local agent, and file saving) are not part of the web chat mode.
 */
function detectChatIntent(
  text: string,
): "generate" | "modify" | "review" | "chat" {
  const value = text.toLowerCase();
  if (/\b(review|audit|find issues|find bugs)\b/.test(value)) return "review";
  if (/(modify|change|update|refactor|add|fix|improve|edit)\b/.test(value))
    return "modify";
  if (/(generate|create|build me|make|scaffold|new project)\b/.test(value))
    return "generate";
  return "chat";
}

/** Remove intent keywords so the rest of the sentence can seed a prompt. */
function stripIntentKeywords(text: string): string {
  return text
    .replace(
      /^(please\s+)?(devforge[,:]\s*)?(can you\s+)?(now\s+)?(generate|create|modify|update|change|refactor|improve|review|audit)\b/i,
      "",
    )
    .replace(/\b(the\s+)?(project|source code|code|files)\b\s*$/i, "")
    .trim();
}

/** True for transient AI/API failures that are safe to retry automatically. */
function isRetryableAiRequestError(cause: unknown): boolean {
  if (cause instanceof TypeError) return true; // fetch network failure
  const message = cause instanceof Error ? cause.message.toLowerCase() : "";
  if (!message) return false;
  return (
    message.includes("timed out") ||
    message.includes("timeout") ||
    message.includes("failed to fetch") ||
    message.includes("network") ||
    /http 429/.test(message) ||
    /http 5\d\d/.test(message) ||
    /\b(429|500|502|503|504)\b/.test(message) ||
    message.includes("rate limit") ||
    message.includes("overloaded")
  );
}

function App({ user }: { user: User }) {
  // Message dialogs and confirmations share one resolver so every action is modal-based.
  type ModalKind = "info" | "success" | "warning" | "error";
  // Optional labels distinguish a confirmation dialog from a dismiss-only message.
  type ModalState = {
    kind: ModalKind;
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
  };

  // Dashboard selection and transient state for independent workflow panels.
  const [projects, setProjects] = useState<any[]>([]);
  const activeApiRequests = useSyncExternalStore(
    subscribeToApiActivity,
    getApiActivitySnapshot,
    () => 0,
  );
  const hasApiActivity = activeApiRequests > 0;
  const [showApiLoading, setShowApiLoading] = useState(false);
  useEffect(() => {
    if (!hasApiActivity) {
      setShowApiLoading(false);
      return;
    }
    const timeout = window.setTimeout(() => setShowApiLoading(true), 250);
    return () => window.clearTimeout(timeout);
  }, [hasApiActivity]);
  const [modal, setModal] = useState<ModalState | null>(null);
  const modalResolver = useRef<((confirmed: boolean) => void) | null>(null);
  const [selected, setSelected] = useState<any>();
  const [selectedAIProvider, setSelectedAIProvider] = useState<AIProvider>(
    () => {
      const saved = window.localStorage.getItem("devforge-ai-provider");
      return saved === "OPENAI" || saved === "CUSTOM" ? saved : "OPENROUTER";
    },
  );
  const [aiProviderConfigs, setAIProviderConfigs] = useState<AIProviderInfo[]>(
    [],
  );
  const [providerSettingsExpanded, setProviderSettingsExpanded] =
    useState(false);
  const [providerSettingsProvider, setProviderSettingsProvider] =
    useState<AIProvider>("OPENROUTER");
  const [providerApiKeyDraft, setProviderApiKeyDraft] = useState("");
  const [providerModelDraft, setProviderModelDraft] = useState("");
  const [providerBaseUrlDraft, setProviderBaseUrlDraft] = useState("");
  const [providerFallbackDraft, setProviderFallbackDraft] =
    useState<AIProvider | "">("");
  const [providerFallbackModelDraft, setProviderFallbackModelDraft] =
    useState("");
  const [providerTemperatureDraft, setProviderTemperatureDraft] =
    useState("");
  const [providerMaxTokensDraft, setProviderMaxTokensDraft] = useState("");
  const [providerSaving, setProviderSaving] = useState(false);
  const [renamingProject, setRenamingProject] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [renameSaving, setRenameSaving] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [logs, setLogs] = useState<string[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [knowledgeBaseOpen, setKnowledgeBaseOpen] = useState(false);
  // Keep the last failed chat question so the Retry button can replay it.
  const [lastFailedChatQuestion, setLastFailedChatQuestion] = useState<
    string | null
  >(null);
  const [deletingProjectId, setDeletingProjectId] = useState<string | null>(
    null,
  );
  const [removingImportedProjectId, setRemovingImportedProjectId] = useState<
    string | null
  >(null);
  // Background run state is kept in a hook so polling and cancellation survive UI rerenders.
  const {
    operation: activeOperation,
    runId,
    error: generationError,
    isBusy,
    generate: runGeneration,
    review: runReview,
    reset: resetGeneration,
  } = useProjectGeneration();

  useEffect(() => {
    window.localStorage.setItem("devforge-ai-provider", selectedAIProvider);
  }, [selectedAIProvider]);

  useEffect(() => {
    const config = aiProviderConfigs.find(
      (item) => item.provider === providerSettingsProvider,
    );
    setProviderModelDraft(config?.model || "");
    setProviderBaseUrlDraft(config?.baseUrl || "");
    setProviderFallbackDraft(config?.fallbackProvider || "");
    setProviderFallbackModelDraft(config?.fallbackModel || "");
    setProviderTemperatureDraft(
      config?.temperature === null || config?.temperature === undefined
        ? ""
        : String(config.temperature),
    );
    setProviderMaxTokensDraft(
      config?.maxTokens === null || config?.maxTokens === undefined
        ? ""
        : String(config.maxTokens),
    );
    setProviderApiKeyDraft("");
  }, [aiProviderConfigs, providerSettingsProvider]);

  // Resolve any pending confirmation before closing the shared message modal.
  function closeModal(confirmed = false) {
    modalResolver.current?.(confirmed);
    modalResolver.current = null;
    setModal(null);
  }

  // Replace any current message with a non-blocking informational modal.
  function showModal(kind: ModalKind, title: string, message: string) {
    if (modalResolver.current) closeModal(false);
    setModal({ kind, title, message });
  }

  // Present a confirmation modal and return the user's explicit choice.
  function confirmModal(
    title: string,
    message: string,
    confirmLabel = "Continue",
  ): Promise<boolean> {
    if (modalResolver.current) closeModal(false);
    setModal({
      kind: "warning",
      title,
      message,
      confirmLabel,
      cancelLabel: "Cancel",
    });
    return new Promise((resolve) => {
      modalResolver.current = resolve;
    });
  }

  useEffect(() => {
    if (generationError) {
      showModal("error", "Operation failed", generationError);
    }
  }, [generationError]);

  // Load the user's project list and select an initial project when available.
  async function load() {
    const projectResponse = await api.projects();
    setProjects(projectResponse.projects);
    if (!selected && projectResponse.projects[0]) {
      const first = await api.project(projectResponse.projects[0].id);
      setSelected(first.project);
    }
  }

  async function refreshAIProviders() {
    const response = await api.providers();
    setAIProviderConfigs(response.providers);
  }

  function selectProviderSettings(provider: AIProvider) {
    setProviderSettingsProvider(provider);
    const config = aiProviderConfigs.find((item) => item.provider === provider);
    setProviderModelDraft(config?.model || "");
    setProviderBaseUrlDraft(config?.baseUrl || "");
    setProviderApiKeyDraft("");
  }

  async function saveAIProviderSettings() {
    if (providerSaving) return;
    setProviderSaving(true);
    try {
      await api.saveAIProvider(providerSettingsProvider, {
        ...(providerApiKeyDraft.trim()
          ? { apiKey: providerApiKeyDraft.trim() }
          : {}),
        model: providerModelDraft.trim(),
        fallbackProvider: providerFallbackDraft || null,
        fallbackModel: providerFallbackModelDraft.trim() || null,
        temperature: providerTemperatureDraft
          ? Number(providerTemperatureDraft)
          : null,
        maxTokens: providerMaxTokensDraft ? Number(providerMaxTokensDraft) : null,
        ...(providerSettingsProvider === "CUSTOM"
          ? { baseUrl: providerBaseUrlDraft.trim() }
          : {}),
      });
      setProviderApiKeyDraft("");
      await refreshAIProviders();
      setLogs((current) => [
        ...current,
        `${providerSettingsProvider} provider settings saved.`,
      ]);
      showModal(
        "success",
        "AI provider saved",
        "Provider settings were saved. The API key is encrypted and will not be shown again.",
      );
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Could not save AI provider settings.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not save AI provider", message);
    } finally {
      setProviderSaving(false);
    }
  }

  async function removeAIProviderSettings() {
    const config = aiProviderConfigs.find(
      (item) => item.provider === providerSettingsProvider,
    );
    if (!config?.hasUserKey || providerSaving) return;
    if (
      !(await confirmModal(
        "Remove saved API key",
        `Remove your saved ${config.label} API key? The default server provider configuration, if any, will not be changed.`,
        "Remove key",
      ))
    ) {
      return;
    }
    setProviderSaving(true);
    try {
      await api.deleteAIProvider(providerSettingsProvider);
      setProviderApiKeyDraft("");
      await refreshAIProviders();
      setLogs((current) => [
        ...current,
        `Removed saved ${providerSettingsProvider} API key.`,
      ]);
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Could not remove the saved provider key.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not remove API key", message);
    } finally {
      setProviderSaving(false);
    }
  }

  useEffect(() => {
    load().catch((cause) => {
      const message =
        cause instanceof Error ? cause.message : "Could not load projects.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not load projects", message);
    });
    void refreshAIProviders().catch((cause) => {
      const message =
        cause instanceof Error
          ? cause.message
          : "Could not load AI provider settings.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not load AI provider settings", message);
    });
    // Initial page load only. Selection changes are handled by the project buttons.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Create a blank project and initialize the workspace around it.
  async function create() {
    try {
      const response = await api.createProject({
        name: "New Codevia Project",
        description: "AI generated software project",
        stack: "TypeScript + React + PostgreSQL",
      });
      setProjects((current) => [response.project, ...current]);
      setSelected(response.project);
      setRenamingProject(false);
      setPrompt("");
      setChatMessages([]);
      resetGeneration();
      showModal(
        "success",
        "Project created",
        `Created "${response.project.name}".`,
      );
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not create project.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not create project", message);
    }
  }

  // Persist a project display name without changing its code or project settings.
  async function renameSelectedProject() {
    if (!selected || renameSaving) return;
    const name = renameDraft.trim();
    if (!name) {
      showModal("warning", "Project name required", "Enter a project name.");
      return;
    }
    if (name.length > 120) {
      showModal(
        "warning",
        "Project name too long",
        "Project names must be 120 characters or fewer.",
      );
      return;
    }
    if (name === selected.name) {
      setRenamingProject(false);
      return;
    }

    setRenameSaving(true);
    try {
      const response = await api.renameProject(selected.id, name);
      setSelected((current: any) =>
        current?.id === selected.id
          ? { ...current, ...response.project }
          : current,
      );
      setProjects((current) =>
        current.map((project) =>
          project.id === selected.id
            ? { ...project, ...response.project }
            : project,
        ),
      );
      setRenamingProject(false);
      setLogs((current) => [
        ...current,
        `Renamed project to "${response.project.name}".`,
      ]);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not rename project.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not rename project", message);
    } finally {
      setRenameSaving(false);
    }
  }

  // Permanently delete a project's Codevia records after explicit confirmation.
  async function deleteProject(project: { id: string; name: string }) {
    const confirmed = await confirmModal(
      "Delete project",
      `Permanently delete "${project.name}" and its saved artifacts, runs, and history? Any copy already synced to your PC will not be deleted.`,
      "Delete project",
    );
    if (!confirmed || deletingProjectId) return;

    setDeletingProjectId(project.id);
    try {
      await api.deleteProject(project.id);
      setProjects((current) =>
        current.filter((item) => item.id !== project.id),
      );

      if (selected?.id === project.id) {
        setSelected(undefined);
        setPrompt("");
        resetGeneration();
      }

      setLogs((current) => [
        ...current,
        `Deleted project "${project.name}" and its saved data.`,
      ]);
      showModal(
        "success",
        "Project deleted",
        `Deleted "${project.name}" and its saved data.`,
      );
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not delete project.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not delete project", message);
    } finally {
      setDeletingProjectId(null);
    }
  }

  // Remove only the Codevia copy of an import; source files on the PC are separate.
  async function removeImportedProject(project: { id: string; name: string }) {
    const confirmed = await confirmModal(
      "Remove imported project",
      `Remove "${project.name}" and its imported files, artifacts, and history from Codevia? The original project files on your PC will not be changed or deleted.`,
      "Remove from Codevia",
    );
    if (!confirmed || removingImportedProjectId || deletingProjectId) return;

    setRemovingImportedProjectId(project.id);
    try {
      await api.removeImportedProject(project.id);
      setProjects((current) =>
        current.filter((item) => item.id !== project.id),
      );

      if (selected?.id === project.id) {
        setSelected(undefined);
        setPrompt("");
        resetGeneration();
      }

      setLogs((current) => [
        ...current,
        `Removed imported project "${project.name}" from Codevia. The local PC files were left untouched.`,
      ]);
      showModal(
        "success",
        "Imported project removed",
        `"${project.name}" and its Codevia copy were removed. The original files on your PC were left untouched.`,
      );
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Could not remove the imported project.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not remove imported project", message);
    } finally {
      setRemovingImportedProjectId(null);
    }
  }

  // Load a project and reset project-specific operation state.
  async function selectProject(projectId: string) {
    try {
      const response = await api.project(projectId);
      setSelected(response.project);
      setRenamingProject(false);
      setPrompt("");
      setChatMessages([]);
      resetGeneration();
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not open project.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not open project", message);
    }
  }

  // Every AI process runs from chat: plain questions are answered, and
  // requests like "generate...", "modify...", or "review..."
  // trigger the matching Codevia workflow and report each step in the chat.
  async function sendChatMessage() {
    const question = chatInput.trim();
    if (!selected || !question || chatBusy) return;

    const intent = detectChatIntent(question);
    const nextMessages: ChatMessage[] = [
      ...chatMessages.slice(-11),
      { role: "user", content: question },
    ];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatBusy(true);
    setLastFailedChatQuestion(null);
    const say = (text: string) =>
      setChatMessages((current) => [
        ...current,
        { role: "assistant", content: text },
      ]);
    try {
      if (intent === "generate" || intent === "modify") {
        const requestText = stripIntentKeywords(question);
        if (intent === "modify" && !generatedFiles.length) {
          say(
            "There are no generated files yet. Describe the project you want and I will generate it first.",
          );
          return;
        }
        say(
          intent === "modify"
            ? `Applying your modification request${requestText ? `: “${requestText}”` : ""}. Steps: plan → generate → save files.`
            : `Starting project generation${requestText ? `: “${requestText}”` : ""}. Steps: plan → generate → save files.`,
        );
        const completedRun = await runGeneration(
          selected.id,
          requestText || prompt || selected.description || selected.name,
          selectedAIProvider,
          intent,
        );
        if (!completedRun) {
          say(
            generationError
              ? `The ${intent} run failed: ${generationError}`
              : `The ${intent} run did not complete. Check recent activity and retry.`,
          );
          return;
        }
        const [projectResponse, projectsResponse] = await Promise.all([
          api.project(selected.id),
          api.projects(),
        ]);
        setSelected(projectResponse.project);
        setProjects(projectsResponse.projects);
        setPrompt("");
        const count = Array.isArray(projectResponse.project.artifacts)
          ? (
              projectResponse.project.artifacts.find(
                (artifact: any) => artifact.type === "CODE",
              )?.content ?? []
            ).length
          : 0;
        say(
          `${intent === "modify" ? "Modification" : "Generation"} complete. ${count} file(s) are saved in the project. Use “Save to my PC” in the generated files panel (or ask me to) to write them to a local folder.`,
        );
        return;
      }
      if (intent === "review") {
        if (!generatedFiles.length) {
          say(
            "Nothing to review yet — generate the project code first, then ask me to review it.",
          );
          return;
        }
        say("Running an AI code review. Steps: analyze → findings → save.");
        const completedRun = await runReview(selected.id, selectedAIProvider);
        if (!completedRun) {
          say(
            generationError
              ? `The review run failed: ${generationError}`
              : "The review run did not complete. Check recent activity and retry.",
          );
          return;
        }
        const [projectResponse] = await Promise.all([api.project(selected.id)]);
        setSelected(projectResponse.project);
        const artifacts = Array.isArray(projectResponse.project.artifacts)
          ? projectResponse.project.artifacts
          : [];
        const latest = [...artifacts]
          .reverse()
          .find((artifact: any) => artifact.type === "REVIEW");
        const summary = latest?.content?.summary;
        const findings = Array.isArray(latest?.content?.findings)
          ? latest.content.findings
          : [];
        say(
          `Review complete: ${findings.length} finding(s).${summary ? `\n\nSummary: ${summary}` : ""}\nFull details are in the Latest AI code review panel.`,
        );
        return;
      }
      // Plain assistant question.
      const response = await api.chat(
        selected.id,
        nextMessages,
        selectedAIProvider,
      );
      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: response.answer,
          citations: response.citations,
        },
      ]);
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Could not get an AI response.";
      const canRetry = isRetryableAiRequestError(cause);
      // Transient AI/network failures are retried automatically before an error is shown.
      if (canRetry) {
        say(
          `The AI request failed transiently (${message}). Retrying automatically…`,
        );
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          try {
            await new Promise((resolve) =>
              window.setTimeout(resolve, 750 * attempt),
            );
            const response = await api.chat(
              selected.id,
              nextMessages,
              selectedAIProvider,
            );
            setChatMessages((current) => [
              ...current,
              {
                role: "assistant",
                content: response.answer,
                citations: response.citations,
              },
            ]);
            setChatBusy(false);
            return;
          } catch (retryCause) {
            cause = retryCause;
          }
        }
      }
      const finalMessage =
        cause instanceof Error
          ? cause.message
          : "Could not get an AI response.";
      setLastFailedChatQuestion(question);
      // Retry and error reporting stay inside the chat panel; no alert modal.
      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: `Sorry, that failed: ${finalMessage}. Use the Retry button below to send the request again.`,
        },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  // Derive the current saved code and review data for the chat panels.
  const artifacts = Array.isArray(selected?.artifacts)
    ? selected.artifacts
    : [];
  const codeArtifact = artifacts.find(
    (artifact: any) => artifact.type === "CODE",
  );
  const codeContent = codeArtifact?.content;
  const generatedFiles = Array.isArray(codeContent) ? codeContent : [];
  const reviewArtifacts = artifacts.filter(
    (artifact: any) =>
      artifact.type === "REVIEW" &&
      artifact.content?.codeArtifactId === codeArtifact?.id,
  );
  const latestReview = reviewArtifacts[reviewArtifacts.length - 1];
  const reviewContent = latestReview?.content;
  const reviewFindings = Array.isArray(reviewContent?.findings)
    ? reviewContent.findings
    : [];

  // Render the chat history sidebar and the AI chat workspace.
  return (
    <div className="h-screen flex flex-col bg-slate-950">
      {/* Global session status and sign-out controls. */}
      <header className="h-16 border-b border-slate-800 px-5 flex items-center justify-between">
        <BrandWordmark />
        <div className="flex gap-4 items-center text-sm">
          {(user as User).role === "ADMIN" && (
            <a
              href="/admin"
              className="text-indigo-300 transition hover:text-white"
            >
              Admin
            </a>
          )}
          <a
            href="/guide"
            className="text-slate-300 transition hover:text-white"
          >
            User guide
          </a>
          <span className="text-slate-400">
            {user.githubUsername || user.email}
          </span>
          <button
            onClick={() => api.logout().then(() => location.reload())}
            className="text-slate-400 hover:text-white"
          >
            Logout
          </button>
        </div>
      </header>
      {showApiLoading && (
        <div
          className="api-loading-indicator"
          role="status"
          aria-live="polite"
          aria-label="Waiting for an API response"
        >
          <span className="api-loading-spinner" aria-hidden="true" />
          <span>Waiting for response...</span>
        </div>
      )}

      <div className="flex-1 grid grid-cols-[260px_1fr_360px] min-h-0">
        {/* ChatGPT-style chat history: every project is one saved conversation. */}
        <aside className="border-r border-slate-800 bg-slate-950/60 flex min-h-0 flex-col">
          <div className="p-3">
            <button
              onClick={create}
              className="w-full rounded-lg border border-slate-700 px-3 py-2.5 text-sm font-medium text-slate-200 transition hover:border-indigo-400 hover:text-white"
            >
              + New chat
            </button>
          </div>
          <div className="px-4 pb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Chat history
          </div>
          <nav className="flex-1 space-y-1 overflow-auto px-2 pb-4" aria-label="Chat history">
            {projects.map((project) => {
              const isActive = selected?.id === project.id;
              const actionDisabled =
                deletingProjectId !== null || removingImportedProjectId !== null;
              return (
                <div
                  key={project.id}
                  className={`group rounded-lg transition ${
                    isActive ? "bg-slate-800" : "hover:bg-slate-900"
                  }`}
                >
                  <button
                    onClick={() => void selectProject(project.id)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left"
                    aria-current={isActive ? "true" : undefined}
                  >
                    <span
                      className="shrink-0 text-xs text-slate-500"
                      aria-hidden="true"
                    >
                      ▸
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-200">
                      {project.name}
                    </span>
                    <span
                      className={`shrink-0 text-[10px] uppercase ${
                        project.status === "FAILED"
                          ? "text-red-300"
                          : project.status === "GENERATING"
                            ? "text-amber-300"
                            : "text-emerald-300/80"
                      }`}
                    >
                      {project.status === "READY" ? "" : project.status}
                    </span>
                  </button>
                  {isActive && (
                    <div className="flex gap-1 px-3 pb-2">
                      <button
                        type="button"
                        disabled={actionDisabled}
                        onClick={() => {
                          setRenameDraft(project.name);
                          setRenamingProject(true);
                        }}
                        className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 transition hover:border-indigo-400 disabled:opacity-50"
                        aria-label={`Rename ${project.name}`}
                      >
                        Rename
                      </button>
                      {project.stack === "Imported project" &&
                        project.description?.startsWith(
                          "Imported from local workspace:",
                        ) && (
                          <button
                            type="button"
                            disabled={actionDisabled}
                            onClick={() => void removeImportedProject(project)}
                            className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-400 transition hover:border-amber-400 hover:text-amber-300 disabled:opacity-50"
                            aria-label={`Remove imported ${project.name} from Codevia`}
                          >
                            {removingImportedProjectId === project.id
                              ? "Removing..."
                              : "Remove"}
                          </button>
                        )}
                      <button
                        type="button"
                        disabled={actionDisabled}
                        onClick={() => void deleteProject(project)}
                        className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-400 transition hover:border-red-400 hover:text-red-300 disabled:opacity-50"
                        aria-label={`Delete ${project.name}`}
                      >
                        {deletingProjectId === project.id ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {!projects.length && (
              <p className="px-3 py-2 text-sm text-slate-500">
                No chats yet. Start a new chat to begin.
              </p>
            )}
          </nav>
          <div className="border-t border-slate-800 px-3 py-3 text-xs text-slate-500">
            Signed in as {user.githubUsername || user.email}
          </div>
        </aside>

        {/* Selected chat workspace: project review findings and provider settings. */}
        <main className="min-w-0 overflow-auto p-6">
          {!selected ? (
            <div className="h-full grid place-items-center text-slate-500">
              Start a new chat to begin.
            </div>
          ) : (
            <>
              <div className="flex justify-between gap-4">
                <div>
                  {renamingProject ? (
                    <form
                      className="flex flex-wrap items-center gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void renameSelectedProject();
                      }}
                    >
                      <input
                        autoFocus
                        aria-label="Project name"
                        maxLength={120}
                        value={renameDraft}
                        onChange={(event) => setRenameDraft(event.target.value)}
                        disabled={renameSaving}
                        className="min-w-[16rem] rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-lg font-semibold text-white outline-none focus:border-indigo-500 disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={renameSaving || !renameDraft.trim()}
                        className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-50"
                      >
                        {renameSaving ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        disabled={renameSaving}
                        onClick={() => setRenamingProject(false)}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-slate-500 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-2xl font-bold">{selected.name}</h2>
                      <button
                        type="button"
                        onClick={() => {
                          setRenameDraft(selected.name);
                          setRenamingProject(true);
                        }}
                        className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 transition hover:border-indigo-400 hover:text-indigo-200"
                      >
                        Rename
                      </button>
                    </div>
                  )}
                  <p className="text-slate-400 mt-1">{selected.description}</p>
                </div>
                <span className="h-fit rounded-full bg-slate-800 px-3 py-1 text-xs">
                  {selected.status}
                </span>
              </div>

              {/* Findings are tied to the code artifact reviewed by the latest run. */}
              {latestReview && (
                <section
                  className="mt-5 glass rounded-2xl p-4"
                  aria-label="Latest AI code review"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-semibold">
                      Latest AI code review
                    </div>
                    <span className="text-xs text-slate-500">
                      {reviewFindings.length} finding
                      {reviewFindings.length === 1 ? "" : "s"} · saved
                    </span>
                  </div>
                  {typeof reviewContent?.summary === "string" && (
                    <p className="mt-3 text-sm leading-6 text-slate-300">
                      {reviewContent.summary}
                    </p>
                  )}
                  <div className="mt-3 space-y-2">
                    {reviewFindings.length ? (
                      reviewFindings.map((finding: any, index: number) => (
                        <details
                          key={`${finding.filePath}-${finding.title}-${index}`}
                          className="rounded-lg border border-slate-800 bg-slate-950/60"
                        >
                          <summary className="cursor-pointer px-3 py-2.5 text-sm text-slate-200">
                            <span
                              className={`mr-2 text-xs font-semibold ${finding.severity === "CRITICAL" || finding.severity === "HIGH" ? "text-red-300" : finding.severity === "MEDIUM" ? "text-amber-300" : "text-slate-400"}`}
                            >
                              {finding.severity}
                            </span>
                            {finding.title}
                            <span className="ml-2 text-xs text-slate-500">
                              {finding.filePath}
                            </span>
                          </summary>
                          <div className="space-y-3 border-t border-slate-800 p-3 text-sm">
                            <p className="leading-6 text-slate-400">
                              {finding.description}
                            </p>
                            <div>
                              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-300">
                                Suggested fix
                              </p>
                              <p className="leading-6 text-slate-300">
                                {finding.suggestedFix}
                              </p>
                            </div>
                          </div>
                        </details>
                      ))
                    ) : (
                      <p className="rounded-lg bg-slate-950/60 p-3 text-sm text-emerald-300">
                        No actionable findings.
                      </p>
                    )}
                  </div>
                </section>
              )}

              {/* Chat settings: provider selection and API key management. */}
              <div className="mt-5 glass rounded-2xl p-4">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm font-semibold">
                    AI provider
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    AI provider
                    <select
                      value={selectedAIProvider}
                      disabled={isBusy}
                      onChange={(event) =>
                        setSelectedAIProvider(event.target.value as AIProvider)
                      }
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500 disabled:opacity-50"
                    >
                      {aiProviderConfigs.map((provider) => (
                        <option
                          key={provider.provider}
                          value={provider.provider}
                        >
                          {provider.label}
                          {provider.configured ? "" : " · setup required"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <details
                  open={providerSettingsExpanded}
                  onToggle={(event) =>
                    setProviderSettingsExpanded(event.currentTarget.open)
                  }
                  className="mb-4 rounded-xl border border-slate-800 bg-slate-950/50"
                >
                  <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-300 hover:text-white">
                    AI provider settings
                  </summary>
                  <div className="space-y-3 border-t border-slate-800 p-4">
                    <p className="text-xs leading-5 text-slate-500">
                      Provider settings and keys apply only to your account.
                      Keys are encrypted before storage and never returned to
                      the browser. OpenAI-compatible services (including
                      compatible endpoints from other AI providers) can use
                      Custom.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs text-slate-400">
                        Provider to configure
                        <select
                          value={providerSettingsProvider}
                          onChange={(event) =>
                            selectProviderSettings(
                              event.target.value as AIProvider,
                            )
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
                        >
                          <option value="OPENROUTER">OpenRouter</option>
                          <option value="OPENAI">OpenAI</option>
                          <option value="CUSTOM">
                            Custom OpenAI-compatible
                          </option>
                        </select>
                      </label>
                      <label className="text-xs text-slate-400">
                        Model
                        <input
                          value={providerModelDraft}
                          onChange={(event) =>
                            setProviderModelDraft(event.target.value)
                          }
                          maxLength={200}
                          placeholder={
                            providerSettingsProvider === "OPENROUTER"
                              ? "openrouter/free"
                              : providerSettingsProvider === "OPENAI"
                                ? "gpt-4o-mini"
                                : "Model ID from your provider"
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
                        />
                      </label>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs text-slate-400">
                        Fallback provider
                        <select
                          value={providerFallbackDraft}
                          onChange={(event) =>
                            setProviderFallbackDraft(
                              event.target.value as AIProvider | "",
                            )
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
                        >
                          <option value="">Disabled</option>
                          <option value={providerSettingsProvider}>
                            Same provider (alternate model)
                          </option>
                          {aiProviderConfigs
                            .filter(
                              (item) =>
                                item.provider !== providerSettingsProvider &&
                                item.configured,
                            )
                            .map((item) => (
                              <option key={item.provider} value={item.provider}>
                                {item.label}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label className="text-xs text-slate-400">
                        Fallback model (optional)
                        <input
                          value={providerFallbackModelDraft}
                          onChange={(event) =>
                            setProviderFallbackModelDraft(event.target.value)
                          }
                          maxLength={200}
                          disabled={!providerFallbackDraft}
                          placeholder="Alternate model ID; blank uses fallback provider model"
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500 disabled:opacity-50"
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Temperature (0–2; blank uses provider default)
                        <input
                          type="number"
                          min={0}
                          max={2}
                          step={0.1}
                          value={providerTemperatureDraft}
                          onChange={(event) =>
                            setProviderTemperatureDraft(event.target.value)
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
                        />
                      </label>
                      <label className="text-xs text-slate-400">
                        Maximum output tokens (1–32768; blank uses provider default)
                        <input
                          type="number"
                          min={1}
                          max={32768}
                          step={1}
                          value={providerMaxTokensDraft}
                          onChange={(event) =>
                            setProviderMaxTokensDraft(event.target.value)
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] leading-5 text-slate-500">
                      Fallback is attempted only for connection failures and
                      transient HTTP errors (408, 425, 429, and 5xx), not for
                      invalid credentials or model names.
                    </p>
                    {providerSettingsProvider === "CUSTOM" && (
                      <label className="block text-xs text-slate-400">
                        Public HTTPS API base URL
                        <input
                          type="url"
                          value={providerBaseUrlDraft}
                          onChange={(event) =>
                            setProviderBaseUrlDraft(event.target.value)
                          }
                          maxLength={2048}
                          placeholder="https://api.example.com/v1"
                          className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
                        />
                        <span className="mt-1 block text-[11px] text-slate-500">
                          Must support the OpenAI-compatible /chat/completions
                          API. Private/local endpoints are not allowed.
                        </span>
                      </label>
                    )}
                    <label className="block text-xs text-slate-400">
                      API key
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={providerApiKeyDraft}
                        onChange={(event) =>
                          setProviderApiKeyDraft(event.target.value)
                        }
                        maxLength={4096}
                        placeholder={
                          aiProviderConfigs.find(
                            (provider) =>
                              provider.provider === providerSettingsProvider,
                          )?.hasUserKey
                            ? "Saved key is hidden; enter a new key to replace it"
                            : "Enter your provider API key"
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 outline-none focus:border-indigo-500"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void saveAIProviderSettings()}
                        disabled={providerSaving}
                        className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-50"
                      >
                        {providerSaving ? "Saving..." : "Save provider"}
                      </button>
                      {aiProviderConfigs.find(
                        (provider) =>
                          provider.provider === providerSettingsProvider,
                      )?.hasUserKey && (
                        <button
                          type="button"
                          onClick={() => void removeAIProviderSettings()}
                          disabled={providerSaving}
                          className="rounded-lg border border-red-500/30 px-3 py-2 text-xs text-red-300 hover:border-red-400 disabled:opacity-50"
                        >
                          Remove saved key
                        </button>
                      )}
                      <span className="text-[11px] text-slate-500">
                        {aiProviderConfigs.find(
                          (provider) =>
                            provider.provider === providerSettingsProvider,
                        )?.configured
                          ? "Configured"
                          : "Not configured yet"}
                      </span>
                    </div>
                  </div>
                </details>
                {isBusy && (
                  <p className="mt-3 text-sm text-amber-300">
                    {activeOperation === "review"
                      ? "AI review is in progress. You can keep this page open; please avoid submitting another operation for this chat."
                      : "Generation is in progress. You can keep this page open; please avoid submitting another operation for this chat."}
                  </p>
                )}
                {runId && (
                  <p className="mt-2 text-xs text-slate-500">
                    Project run: {runId}
                  </p>
                )}
              </div>
            </>
          )}
        </main>

        {/* Chat mode: questions and generate/modify/review requests run here. */}
        <aside className="border-l border-slate-800 flex min-h-0 flex-col">
          <div className="border-b border-slate-800 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="font-semibold">AI Assistant</div>
              <button
                type="button"
                onClick={() => setKnowledgeBaseOpen(true)}
                disabled={!selected}
                className="rounded-lg border border-indigo-500/40 px-2.5 py-1.5 text-xs font-medium text-indigo-200 hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Knowledge Base
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Chat mode only: ask questions, or say “generate a todo app”,
              “modify the header”, or “review my code” to run the matching
              workflow.
            </p>
          </div>
          <div className="flex-1 space-y-3 overflow-auto p-4 text-sm">
            {!chatMessages.length && (
              <p className="text-slate-500">
                {selected
                  ? "Ask anything, or ask me to generate, modify, or review the project. I'll run the workflow and report back."
                  : "Select a chat to start."}
              </p>
            )}
            {chatMessages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`rounded-xl p-3 ${
                  message.role === "user"
                    ? "ml-5 bg-indigo-500/15 text-indigo-100"
                    : "mr-2 border border-slate-800 bg-slate-900 text-slate-200"
                }`}
              >
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {message.role === "user" ? "You" : "Codevia AI"}
                </div>
                <p className="whitespace-pre-wrap leading-6">
                  {message.content}
                </p>
                {message.citations?.length ? (
                  <div className="mt-3 border-t border-slate-700 pt-2">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
                      Knowledge sources
                    </p>
                    <ol className="space-y-1 text-xs">
                      {message.citations.map((citation, citationIndex) => (
                        <li key={citation.id}>
                          <span className="mr-1 text-slate-500">
                            [{citationIndex + 1}]
                          </span>
                          {citation.uri.startsWith("https://") ? (
                            <a
                              href={citation.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="text-indigo-300 underline underline-offset-2 hover:text-indigo-200"
                            >
                              {citation.sourceName}
                              {citation.path ? ` · ${citation.path}` : ""}
                            </a>
                          ) : (
                            <span className="text-slate-400">
                              {citation.sourceName}
                              {citation.path ? ` · ${citation.path}` : ""}
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            ))}
            {chatBusy && (
              <p className="text-xs text-amber-300">
                Thinking about your question...
              </p>
            )}
            {lastFailedChatQuestion && !chatBusy && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-200">
                <p>The last request failed.</p>
                <button
                  type="button"
                  onClick={() => {
                    const question = lastFailedChatQuestion;
                    setLastFailedChatQuestion(null);
                    setChatInput(question);
                    window.setTimeout(() => void sendChatMessage(), 0);
                  }}
                  className="mt-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
                >
                  Retry request
                </button>
              </div>
            )}
          </div>
          <form
            className="border-t border-slate-800 p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void sendChatMessage();
            }}
          >
            <textarea
              value={chatInput}
              onChange={(event) => setChatInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  void sendChatMessage();
                }
              }}
              disabled={!selected || chatBusy}
              maxLength={4000}
              rows={3}
              placeholder={
                selected
                  ? "e.g. generate a portfolio site, modify the header, or review the code… (Ctrl+Enter to send)"
                  : "Select a chat first"
              }
              className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-slate-200 outline-none focus:border-indigo-500 disabled:opacity-50"
            />
            <div className="mt-2 flex items-center justify-between">
              <span className="text-[10px] text-slate-600">
                {chatInput.length}/4000
              </span>
              <button
                type="submit"
                disabled={!selected || !chatInput.trim() || chatBusy}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {chatBusy ? "Answering..." : "Ask"}
              </button>
            </div>
          </form>
          {logs.length > 0 && (
            <details className="max-h-36 overflow-auto border-t border-slate-800 px-3 py-2">
              <summary className="cursor-pointer text-xs text-slate-500">
                Recent activity ({logs.length})
              </summary>
              <div className="mt-2 space-y-2 text-xs text-slate-400">
                {logs.slice(-20).map((entry, index) => (
                  <p key={`${index}-${entry}`}>{entry}</p>
                ))}
              </div>
            </details>
          )}
        </aside>
      </div>

      <footer className="min-h-9 border-t border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>Chat · Generate · Modify · Review · RAG</span>
        <span>
          © {new Date().getFullYear()} Aung Ko Lin. All rights reserved.
        </span>
      </footer>
      {selected && knowledgeBaseOpen && (
        <KnowledgeBasePanel
          key={selected.id}
          projectId={selected.id}
          provider={selectedAIProvider}
          onClose={() => setKnowledgeBaseOpen(false)}
        />
      )}
      {/* All confirmation, status, warning, and error messages use this modal. */}
      {modal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <section
            aria-labelledby="message-modal-title"
            aria-describedby="message-modal-description"
            aria-modal="true"
            role={modal.cancelLabel ? "alertdialog" : "dialog"}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                closeModal(false);
              }
            }}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl shadow-black/50"
          >
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg font-bold ${
                  modal.kind === "error"
                    ? "bg-red-400/10 text-red-300"
                    : modal.kind === "warning"
                      ? "bg-amber-400/10 text-amber-300"
                      : modal.kind === "success"
                        ? "bg-emerald-400/10 text-emerald-300"
                        : "bg-indigo-400/10 text-indigo-300"
                }`}
              >
                {modal.kind === "error"
                  ? "!"
                  : modal.kind === "warning"
                    ? "⚠"
                    : modal.kind === "success"
                      ? "✓"
                      : "i"}
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="message-modal-title"
                  className="text-lg font-semibold text-white"
                >
                  {modal.title}
                </h2>
                <p
                  id="message-modal-description"
                  className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-300"
                >
                  {modal.message}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              {modal.cancelLabel && (
                <button
                  type="button"
                  onClick={() => closeModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
                >
                  {modal.cancelLabel}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => closeModal(Boolean(modal.confirmLabel))}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition ${
                  modal.kind === "error"
                    ? "bg-red-700 hover:bg-red-600"
                    : modal.kind === "warning"
                      ? "bg-amber-600 hover:bg-amber-500"
                      : "bg-indigo-600 hover:bg-indigo-500"
                }`}
              >
                {modal.confirmLabel || "Close"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

/**
 * Admin page: manage every registered user of the web app and VS Code
 * extension. Only ADMIN-role accounts can load it; the API enforces that too.
 */
function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [actingUserId, setActingUserId] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [adminTab, setAdminTab] = useState<"users" | "rag">("users");
  const [search, setSearch] = useState("");

  async function load() {
    try {
      const response = await api.adminUsers();
      setUsers(response.users);
      setStats(response.stats);
      setActingUserId(response.actingUserId);
      setErrorText(null);
    } catch (cause) {
      setErrorText(
        cause instanceof Error ? cause.message : "Could not load users",
      );
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function update(
    id: string,
    patch: { role?: "USER" | "ADMIN"; isBlocked?: boolean },
  ) {
    setBusyId(id);
    try {
      await api.adminUpdateUser(id, patch);
      await load();
    } catch (cause) {
      setErrorText(cause instanceof Error ? cause.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(user: AdminUser) {
    const confirmed = window.confirm(
      `Delete ${user.githubUsername ?? user.githubName ?? user.id}? This permanently removes their projects, artifacts, sessions and agents.`,
    );
    if (!confirmed) return;
    setBusyId(user.id);
    try {
      await api.adminDeleteUser(user.id);
      await load();
    } catch (cause) {
      setErrorText(cause instanceof Error ? cause.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const filtered = users.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [item.githubUsername, item.githubName, item.email, item.role].some(
      (value) => (value ?? "").toLowerCase().includes(q),
    );
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Codevia AI — Admin</h1>
          <p className="text-xs text-slate-400">
            Manage users of the web app and the VS Code extension.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            className="rounded border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"
            onClick={() => (window.location.href = "/")}
          >
            Back to workspace
          </button>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-6">
        <div className="mb-4 flex gap-2">
          <button
            className={adminTab === "users" ? "rounded border border-slate-600 px-3 py-1.5 text-sm bg-slate-800" : "rounded border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"}
            onClick={() => setAdminTab("users")}
          >
            Users
          </button>
          <button
            className={adminTab === "rag" ? "rounded border border-slate-600 px-3 py-1.5 text-sm bg-slate-800" : "rounded border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"}
            onClick={() => setAdminTab("rag")}
          >
            RAG Configuration
          </button>
        </div>
        {adminTab === "rag" ? (
          <AdminRagPanel />
        ) : (
        <>
        {errorText && (
          <div
            role="alert"
            className="mb-4 rounded border border-red-800 bg-red-950/60 px-4 py-2 text-sm text-red-200"
          >
            {errorText}
          </div>
        )}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <StatCard label="Users" value={stats.users} />
            <StatCard label="Projects" value={stats.projects} />
            <StatCard label="AI requests" value={stats.aiRequests} />
            <StatCard label="Active sessions" value={stats.activeSessions} />
          </div>
        )}
        <input
          className="mb-4 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
          placeholder="Search by username, name, email or role…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="overflow-x-auto rounded border border-slate-800">
          <table className="w-full text-sm">
            <thead className="bg-slate-900 text-left text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-3 py-2">User</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Projects</th>
                <th className="px-3 py-2">Last seen</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const self = item.id === actingUserId;
                const busy = busyId === item.id;
                return (
                  <tr
                    key={item.id}
                    className="border-t border-slate-800 align-middle"
                  >
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        {item.avatarUrl && (
                          <img
                            src={item.avatarUrl}
                            alt=""
                            className="h-7 w-7 rounded-full"
                          />
                        )}
                        <div>
                          <div className="font-medium">
                            {item.githubUsername
                              ? `@${item.githubUsername}`
                              : (item.githubName ?? item.id)}
                            {self && (
                              <span className="ml-2 text-xs text-slate-400">
                                (you)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400">
                            {item.email ?? "no email"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={
                          item.role === "ADMIN"
                            ? "rounded bg-indigo-900/70 px-2 py-0.5 text-xs"
                            : "rounded bg-slate-800 px-2 py-0.5 text-xs"
                        }
                      >
                        {item.role}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={
                          item.isBlocked ? "text-red-300" : "text-emerald-300"
                        }
                      >
                        {item.isBlocked ? "Blocked" : "Active"}
                      </span>
                    </td>
                    <td className="px-3 py-2">{item.projectCount}</td>
                    <td className="px-3 py-2 text-xs text-slate-400">
                      {item.lastSeenAt
                        ? new Date(item.lastSeenAt).toLocaleString()
                        : "never"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={busy || self}
                          className="rounded border border-slate-700 px-2 py-1 text-xs hover:bg-slate-800 disabled:opacity-40"
                          onClick={() =>
                            update(item.id, {
                              role: item.role === "ADMIN" ? "USER" : "ADMIN",
                            })
                          }
                        >
                          {item.role === "ADMIN"
                            ? "Revoke admin"
                            : "Make admin"}
                        </button>
                        <button
                          disabled={busy || self}
                          className="rounded border border-slate-700 px-2 py-1 text-xs hover:bg-slate-800 disabled:opacity-40"
                          onClick={() =>
                            update(item.id, { isBlocked: !item.isBlocked })
                          }
                        >
                          {item.isBlocked ? "Unblock" : "Block"}
                        </button>
                        <button
                          disabled={busy || self}
                          className="rounded border border-red-800 px-2 py-1 text-xs text-red-300 hover:bg-red-950 disabled:opacity-40"
                          onClick={() => remove(item)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-6 text-center text-slate-400"
                  >
                    No users match this search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
              </>
        )}
      </main>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded border border-slate-800 bg-slate-900 px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className="text-xl font-semibold">{value}</div>
    </div>
  );
}

// Resolve the current session before rendering either the login or project UI.
function Root() {
  const pathname = window.location.pathname.replace(/\/+$/, "");
  const isPublicGuide = pathname === "/guide";
  const isAdminPage = pathname === "/admin";
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (isPublicGuide) return;
    // Resolve authentication once; the router sends expired sessions back to login.
    // A failed session lookup is treated as signed out, while loading always completes.
    api
      .me()
      .then((response) => setUser(response.user))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isPublicGuide]);
  if (isPublicGuide) return <UserGuide />;
  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-950 text-slate-200">
        <div
          className="flex items-center gap-3"
          role="status"
          aria-live="polite"
        >
          <span className="api-loading-spinner" aria-hidden="true" />
          <span>Loading Codevia AI...</span>
        </div>
      </div>
    );
  }
  if (user) {
    // Non-admins visiting /admin are redirected to the workspace; the admin
    // API itself also rejects non-admin roles with 403.
    if (window.location.pathname === "/admin/rag") {
      return (user as User).role === "ADMIN" ? (
        <AdminRagPanel />
      ) : (
        <App user={user} />
      );
    }
    if (isAdminPage) {
      return (user as User).role === "ADMIN" ? (
        <AdminPage />
      ) : (
        <App user={user} />
      );
    }
    return <App user={user} />;
  }
  return <Login />;
}

createRoot(document.getElementById("root")!).render(<Root />);
