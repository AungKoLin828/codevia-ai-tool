import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type FormEvent,
  type MouseEvent,
} from "react";
import { createRoot } from "react-dom/client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  api,
  getApiActivitySnapshot,
  subscribeToApiActivity,
  type AdminStats,
  type AdminUser,
  type ChatMessage,
  type AIProvider,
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

function AppLink({
  href,
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      props.target === "_blank"
    ) {
      return;
    }
    if (!href?.startsWith("/") || href.startsWith("//")) return;
    event.preventDefault();
    window.history.pushState({}, "", href);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }

  return <a href={href} onClick={navigate} {...props} />;
}

/**
 * Copy button for one code block. Shows “Copied!” briefly after a successful
 * clipboard write so the user knows the code is ready to paste elsewhere.
 */
function CodeCopyButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable (http, permissions); do nothing.
    }
  }
  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label="Copy code"
      className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
        copied
          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
          : "border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200"
      }`}
    >
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

/**
 * Render assistant answers as ChatGPT-style Markdown: headings, bullet and
 * numbered lists, tables, inline code, and fenced code blocks with a copy
 * button. Plain-text content still renders naturally without wrapping.
 */
function AssistantMarkdown({ content }: { content: string }) {
  return (
    <div className="chat-markdown space-y-3 leading-6 text-inherit">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p className="my-2 first:mt-0 last:mb-0">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>
          ),
          li: ({ children }) => (
            <li className="marker:text-slate-500">{children}</li>
          ),
          h1: ({ children }) => (
            <h1 className="mt-4 mb-2 text-lg font-bold first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-4 mb-2 text-base font-bold first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-3 mb-1.5 text-sm font-semibold first:mt-0">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="mt-3 mb-1.5 text-sm font-semibold first:mt-0">
              {children}
            </h4>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-indigo-300 underline underline-offset-2 hover:text-indigo-200"
            >
              {children}
            </a>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, ...props }) => {
            // react-markdown sets no className on fenced blocks without a
            // language, so detect blocks from the <pre> parent instead.
            const isBlock = /language-/.test(className || "");
            if (!isBlock) {
              return (
                <code
                  className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[0.85em] text-indigo-200"
                  {...props}
                >
                  {children}
                </code>
              );
            }
            const codeText = String(children).replace(/\n$/, "");
            return (
              <div className="my-3 overflow-hidden rounded-xl border border-slate-800 bg-[#05070b]">
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-3 py-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wide text-slate-400">
                    {(className || "").replace("language-", "") || "code"}
                  </span>
                  <CodeCopyButton code={codeText} />
                </div>
                <pre className="overflow-auto p-3 font-mono text-xs leading-5 text-slate-200">
                  <code>{children}</code>
                </pre>
              </div>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-indigo-400/50 pl-3 text-slate-300">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-left font-semibold text-slate-200">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border border-slate-800 px-2.5 py-1.5 text-slate-300">
              {children}
            </td>
          ),
          hr: () => <hr className="my-3 border-slate-800" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function SupportedLanguagesPage() {
  const languages = [
    {
      name: "Java",
      extensions: ".java",
      detail: "Maven and Gradle dependency analysis",
    },
    {
      name: "JavaScript",
      extensions: ".js, .jsx, .mjs, .cjs",
      detail: "Node.js and browser project intelligence",
    },
    {
      name: "TypeScript",
      extensions: ".ts, .tsx, .mts, .cts",
      detail: "Symbols, interfaces, types and dependencies",
    },
    {
      name: "Python",
      extensions: ".py",
      detail: "Requirements, pyproject, Pipfile and test commands",
    },
    {
      name: "C#",
      extensions: ".cs, .csproj",
      detail: "PackageReference and .NET project analysis",
    },
    {
      name: "PHP",
      extensions: ".php",
      detail: "Composer dependencies and PHP symbols",
    },
    {
      name: "SQL",
      extensions: ".sql",
      detail: "Table, view and database structure detection",
    },
    {
      name: "HTML",
      extensions: ".html, .htm",
      detail: "Markup and project structure analysis",
    },
    {
      name: "CSS",
      extensions: ".css, .scss, .sass, .less",
      detail: "Style file detection and project analysis",
    },
  ];

  const frameworks = [
    "React",
    "Next.js",
    "Vue",
    "Angular",
    "Svelte",
    "Node.js",
    "Express",
    "NestJS",
    "Spring Boot",
    "Django",
    "FastAPI",
    "Flask",
    "Laravel",
    "Symfony",
    "ASP.NET Core",
  ];

  return (
    <main className="landing min-h-screen">
      <header className="landing-nav sticky top-0 z-30 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 backdrop-blur sm:px-6 sm:py-4">
        <AppLink
          href="/"
          className="inline-flex items-center"
          aria-label="Codevia AI home"
        >
          <BrandWordmark />
        </AppLink>
        <nav
          className="flex items-center gap-3"
          aria-label="Supported technologies navigation"
        >
          <AppLink href="/" className="landing-nav-link">
            Back to home
          </AppLink>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-20 pt-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
          Supported technologies
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
          One AI platform across your development stack.
        </h1>
        <p className="mt-5 max-w-3xl leading-7 text-slate-300">
          Codevia AI detects languages, analyzes project structure, extracts
          symbols, finds dependencies and provides shared build/test
          intelligence through language adapters.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {languages.map((language) => (
            <article key={language.name} className="glass rounded-2xl p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold text-white">
                  {language.name}
                </h2>
                <span className="rounded-md border border-indigo-400/20 bg-indigo-400/10 px-2 py-1 font-mono text-xs text-indigo-200">
                  {language.extensions}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                {language.detail}
              </p>
            </article>
          ))}
        </div>

        <div className="glass mt-10 rounded-2xl p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
            Framework and runtime detection
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {frameworks.map((framework) => (
              <span
                key={framework}
                className="rounded-full border border-slate-700 bg-slate-950/50 px-3 py-1.5 text-sm text-slate-300"
              >
                {framework}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <AppLink
            href="/guest-chat"
            className="inline-flex justify-center rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-500"
          >
            Try guest chat
          </AppLink>
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}

function GuestChatPage() {
  type GuestChatMessage = { role: "user" | "assistant"; content: string };
  const [guestMessages, setGuestMessages] = useState<GuestChatMessage[]>([]);
  const [guestInput, setGuestInput] = useState("");
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [guestRetryNotice, setGuestRetryNotice] = useState<string | null>(null);
  const [lastFailedGuestMessages, setLastFailedGuestMessages] = useState<
    GuestChatMessage[] | null
  >(null);
  const guestBusyRef = useRef(false);
  const guestEndRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    guestEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [guestMessages, guestBusy]);

  async function sendGuestMessage(retryMessages?: GuestChatMessage[]) {
    const question =
      retryMessages?.[retryMessages.length - 1]?.content ?? guestInput.trim();
    if (!question || guestBusyRef.current) return;
    guestBusyRef.current = true;
    const nextMessages = retryMessages ?? [
      ...guestMessages.slice(-5),
      { role: "user", content: question },
    ];
    if (!retryMessages) {
      setGuestMessages(nextMessages);
      setGuestInput("");
      setLastFailedGuestMessages(null);
    }
    setGuestBusy(true);
    setGuestError(null);
    setGuestRetryNotice(null);
    try {
      const response = await withTransientAiRetry(
        () => api.guestChat(nextMessages),
        (message) =>
          setGuestRetryNotice(
            `The AI request failed transiently (${message}). Retrying automatically…`,
          ),
      );
      setGuestMessages((current) => [
        ...current,
        { role: "assistant", content: response.answer },
      ]);
      setLastFailedGuestMessages(null);
    } catch (cause) {
      setGuestError(
        cause instanceof Error
          ? cause.message
          : "Could not get a response. Please try again.",
      );
      setLastFailedGuestMessages(nextMessages);
    } finally {
      setGuestRetryNotice(null);
      guestBusyRef.current = false;
      setGuestBusy(false);
    }
  }

  return (
    <main className="landing min-h-screen">
      <header className="landing-nav sticky top-0 z-30 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 backdrop-blur sm:px-6 sm:py-4">
        <AppLink
          href="/"
          className="inline-flex items-center"
          aria-label="Codevia AI home"
        >
          <BrandWordmark />
        </AppLink>
        <AppLink href="/" className="landing-nav-link">
          Back to home
        </AppLink>
      </header>

      <section className="mx-auto w-full max-w-6xl px-6 pb-12 pt-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
          No sign-in required
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Guest chat
        </h1>
        <p className="mt-4 leading-7 text-slate-400">
          Ask a question about Codevia AI or try a general coding question.
          Messages are not saved and will be cleared when you leave this page.
        </p>

        <section
          className="glass mt-8 flex min-h-[60vh] flex-col rounded-2xl p-4 shadow-2xl shadow-indigo-950/20 sm:min-h-[68vh] sm:p-6"
          aria-label="Guest chat"
        >
          <div
            className="min-h-0 flex-1 space-y-3 overflow-y-auto"
            aria-live="polite"
            aria-relevant="additions"
          >
            {guestMessages.length === 0 && (
              <p className="rounded-xl bg-slate-900/70 p-3 text-sm text-slate-400">
                Ask a question to try the assistant.
              </p>
            )}
            {guestMessages.map((message, index) => (
              <div
                key={index}
                className={
                  message.role === "user"
                    ? "ml-auto max-w-[85%] rounded-2xl bg-indigo-600/80 px-4 py-2.5 text-sm text-white"
                    : "max-w-[95%] rounded-2xl bg-slate-900/80 px-4 py-3 text-sm text-slate-200"
                }
              >
                {message.role === "assistant" ? (
                  <AssistantMarkdown content={message.content} />
                ) : (
                  <p className="whitespace-pre-wrap leading-6">
                    {message.content}
                  </p>
                )}
              </div>
            ))}
            {guestBusy && (
              <p className="text-xs text-amber-300" role="status">
                {guestRetryNotice ?? "Thinking…"}
              </p>
            )}
            {guestError && (
              <div
                className="rounded-xl bg-red-950/50 px-4 py-2.5 text-sm text-red-300"
                role="alert"
              >
                <p>{guestError}</p>
                {lastFailedGuestMessages && (
                  <button
                    type="button"
                    disabled={guestBusy}
                    onClick={() =>
                      void sendGuestMessage(lastFailedGuestMessages)
                    }
                    className="mt-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500 disabled:cursor-wait disabled:opacity-50"
                  >
                    Retry request
                  </button>
                )}
              </div>
            )}
            <div ref={guestEndRef} />
          </div>
          <div className="mt-4 flex gap-2">
            <input
              aria-label="Message"
              value={guestInput}
              onChange={(event) => setGuestInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendGuestMessage();
                }
              }}
              maxLength={2000}
              placeholder="Ask a question… (Enter to send)"
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-200 outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={() => void sendGuestMessage()}
              disabled={guestBusy || !guestInput.trim()}
              className="shrink-0 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-50"
            >
              {guestBusy ? "Sending…" : "Send"}
            </button>
          </div>
          {guestMessages.length > 0 && (
            <button
              type="button"
              disabled={guestBusy}
              onClick={() => {
                setGuestMessages([]);
                setGuestError(null);
                setLastFailedGuestMessages(null);
              }}
              className="mt-3 text-xs text-slate-500 underline-offset-2 transition hover:text-slate-300 hover:underline"
            >
              Clear chat
            </button>
          )}
        </section>
      </section>

      <PublicFooter />
    </main>
  );
}

// Shared public-page footer. One component keeps the home, languages, and
// guest-chat pages visually consistent instead of repeating the markup.
function PublicFooter() {
  return (
    <footer className="border-t border-slate-800/80">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span>
          Codevia AI · Your projects stay yours.{" "}
          <AppLink
            href="/guest-chat"
            className="text-indigo-300 transition hover:text-indigo-200"
          >
            Guest chat
          </AppLink>{" "}
          <AppLink
            href="/languages"
            className="ml-2 text-indigo-300 transition hover:text-indigo-200"
          >
            Languages
          </AppLink>
        </span>
        <span>
          © {new Date().getFullYear()} Aung Ko Lin. All rights reserved.
        </span>
      </div>
    </footer>
  );
}

// Landing screen and GitHub sign-in entry point for unauthenticated visitors.
function Login({ returnTo }: { returnTo?: string } = {}) {
  const [signingIn, setSigningIn] = useState(false);
  function startGitHubLogin() {
    if (signingIn) return;
    setSigningIn(true);
    api.login(returnTo);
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
        "Generate code with the AI provider your administrator selected and save the plans and files.",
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
    ["03", "Admin-controlled AI provider", "Available"],
    ["04", "Project knowledge base with citations", "Available"],
  ];

  return (
    // overflow-x-clip instead of overflow-hidden: a hidden/scroll ancestor
    // creates a new clipping context that breaks position: sticky on the header.
    <main className="landing min-h-screen overflow-x-clip">
      <header className="landing-nav sticky top-0 z-30 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 backdrop-blur sm:px-6 sm:py-4">
        <AppLink
          href="/"
          className="inline-flex items-center"
          aria-label="Codevia AI home"
        >
          <BrandWordmark />
        </AppLink>
        <nav
          className="flex flex-wrap items-center justify-end gap-2 sm:gap-3"
          aria-label="Public navigation"
        >
          <AppLink href="/languages" className="landing-nav-link">
            Languages
          </AppLink>
          <AppLink
            href="/guest-chat"
            className="landing-nav-link landing-nav-link-accent"
          >
            Try guest chat
          </AppLink>
          <button
            onClick={startGitHubLogin}
            disabled={signingIn}
            aria-busy={signingIn}
            className="inline-flex items-center gap-2 rounded-[0.625rem] border border-indigo-400/60 bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-950/40 transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-75"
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

        <div className="glass landing-preview rounded-2xl p-7 shadow-2xl shadow-indigo-950/20 sm:p-9">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
            No sign-in required
          </p>
          <h2 className="mt-4 text-2xl font-bold text-white">
            Try Codevia AI in a separate guest chat.
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Ask a coding question without creating an account. Guest
            conversations are private to this page and are never saved.
          </p>
          <AppLink
            href="/guest-chat"
            className="mt-6 inline-flex rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white transition hover:bg-indigo-500"
          >
            Open guest chat{" "}
            <span className="ml-2" aria-hidden="true">
              →
            </span>
          </AppLink>
        </div>
      </section>

      {/* VS Code extension availability notice. */}
      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div
          className="glass flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center"
          aria-label="VS Code extension availability"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
              Also available for VS Code
            </p>
            <h3 className="mt-2 text-lg font-semibold text-white">
              Codevia AI extension
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Everything runs from chat right inside your editor: generate
              source, review code, analyze errors, create tests, and ask project
              knowledge. Sign in with secure one-time browser pairing — no API
              key is ever entered into VS Code.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 text-sm">
            <span className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 font-mono text-xs text-slate-300">
              Extensions panel → search “Codevia AI”
            </span>
            <span className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 font-mono text-xs text-slate-300">
              Open chat with Ctrl+Alt+D inside VS Code
            </span>
          </div>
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

      <PublicFooter />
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

async function withTransientAiRetry<T>(
  request: () => Promise<T>,
  onRetry: (message: string) => void,
): Promise<T> {
  try {
    return await request();
  } catch (initialCause) {
    if (!isRetryableAiRequestError(initialCause)) throw initialCause;
    const message =
      initialCause instanceof Error
        ? initialCause.message
        : String(initialCause);
    onRetry(message);
    let cause: unknown = initialCause;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 750 * attempt));
      try {
        return await request();
      } catch (retryCause) {
        cause = retryCause;
      }
    }
    throw cause;
  }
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
  // The AI provider is chosen by admins for everyone; it is not shown in the UI.
  const selectedAIProvider = "OPENROUTER" as AIProvider;
  const [renamingProject, setRenamingProject] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [renameSaving, setRenameSaving] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [logs, setLogs] = useState<string[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const chatBusyRef = useRef(false);
  const [workflowTemplates, setWorkflowTemplates] = useState<
    Array<{ id: string; name: string; description: string }>
  >([]);
  const [workflowMenuOpen, setWorkflowMenuOpen] = useState(false);
  const [workflowLoading, setWorkflowLoading] = useState(false);
  const [workflowRunning, setWorkflowRunning] = useState(false);
  const [pendingWorkflowApproval, setPendingWorkflowApproval] = useState<{
    runId: string;
    name: string;
  } | null>(null);
  const chatMessagesRef = useRef<ChatMessage[]>([]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const selectionRequestRef = useRef(0);
  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);
  useEffect(() => {
    if (selected?.id) {
      try {
        localStorage.setItem(
          `codevia.chat.${selected.id}`,
          JSON.stringify(chatMessages.slice(-50)),
        );
      } catch {
        // Chat remains usable when browser storage is unavailable.
      }
    }
  }, [selected?.id, chatMessages]);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [chatMessages, chatBusy]);
  const [knowledgeBaseOpen, setKnowledgeBaseOpen] = useState(false);
  const [lastFailedChatRequest, setLastFailedChatRequest] = useState<{
    question: string;
    messages: ChatMessage[];
  } | null>(null);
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
    if (
      !selected &&
      !selectionRequestRef.current &&
      projectResponse.projects[0]
    ) {
      const first = await api.project(projectResponse.projects[0].id);
      if (!selectionRequestRef.current) {
        setSelected(first.project);
        try {
          const saved = localStorage.getItem(
            `codevia.chat.${first.project.id}`,
          );
          setChatMessages(saved ? JSON.parse(saved) : []);
          chatMessagesRef.current = saved ? JSON.parse(saved) : [];
        } catch {
          setChatMessages([]);
          chatMessagesRef.current = [];
        }
      }
    }
  }

  useEffect(() => {
    load().catch((cause) => {
      const message =
        cause instanceof Error ? cause.message : "Could not load projects.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not load projects", message);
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
      selectionRequestRef.current += 1;
      setSelected(response.project);
      setRenamingProject(false);
      setPrompt("");
      setChatMessages([]);
      chatMessagesRef.current = [];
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
    const requestId = ++selectionRequestRef.current;
    try {
      const response = await api.project(projectId);
      if (requestId !== selectionRequestRef.current) return;
      setSelected(response.project);
      setRenamingProject(false);
      setPrompt("");
      setWorkflowMenuOpen(false);
      setPendingWorkflowApproval(null);
      let saved: ChatMessage[] = [];
      try {
        const raw = localStorage.getItem(`codevia.chat.${projectId}`);
        saved = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
        if (!Array.isArray(saved)) saved = [];
      } catch {
        saved = [];
      }
      setChatMessages(saved);
      chatMessagesRef.current = saved;
      resetGeneration();
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Could not open project.";
      setLogs((current) => [...current, `ERROR: ${message}`]);
      showModal("error", "Could not open project", message);
    }
  }

  async function loadWorkflowTemplates() {
    if (!selected) return;
    setWorkflowLoading(true);
    try {
      const response = await api.workflowTemplates();
      const templates = response.workflows.flatMap((workflow) =>
        typeof workflow.id === "string" &&
        typeof workflow.name === "string" &&
        typeof workflow.description === "string"
          ? [
              {
                id: workflow.id,
                name: workflow.name,
                description: workflow.description,
              },
            ]
          : [],
      );
      setWorkflowTemplates(templates);
      setWorkflowMenuOpen(true);
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Could not load workflow templates";
      showModal("error", "Could not load workflows", message);
    } finally {
      setWorkflowLoading(false);
    }
  }

  async function runProjectWorkflow(input: {
    templateId?: string;
    runId?: string;
    approved?: boolean;
    name: string;
  }) {
    if (!selected || workflowRunning || chatBusyRef.current) return;
    setWorkflowRunning(true);
    setWorkflowMenuOpen(false);
    try {
      const result = await api.runWorkflow({
        templateId: input.templateId,
        runId: input.runId,
        approved: input.approved,
        projectId: selected.id,
      });
      const summary = [
        `Workflow: ${input.name} — ${result.status}`,
        ...result.state.steps.map(
          (step) =>
            `${step.stepId}: ${step.status}${step.error ? ` — ${step.error}` : ""}${step.output ? `\n${step.output.slice(0, 2000)}` : ""}`,
        ),
      ].join("\n\n");
      setChatMessages((current) => [
        ...current,
        { role: "assistant", content: summary },
      ]);
      if (result.status === "awaiting-approval") {
        setPendingWorkflowApproval({ runId: result.runId, name: input.name });
      } else {
        setPendingWorkflowApproval(null);
      }
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "Workflow execution failed";
      setChatMessages((current) => [
        ...current,
        { role: "assistant", content: `Workflow failed: ${message}` },
      ]);
    } finally {
      setWorkflowRunning(false);
    }
  }

  // Every AI process runs from chat: plain questions are answered, and
  // requests like "generate...", "modify...", or "review..."
  // trigger the matching Codevia workflow and report each step in the chat.
  async function sendChatMessage(retryRequest?: {
    question: string;
    messages: ChatMessage[];
  }) {
    const question = retryRequest?.question ?? chatInput.trim();
    if (!selected || !question || chatBusyRef.current) return;
    chatBusyRef.current = true;

    const intent = detectChatIntent(question);
    const nextMessages: ChatMessage[] = retryRequest?.messages ?? [
      ...chatMessagesRef.current.slice(-11),
      { role: "user", content: question },
    ];
    setChatMessages(nextMessages);
    chatMessagesRef.current = nextMessages;
    setChatInput("");
    setChatBusy(true);
    setLastFailedChatRequest(null);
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
      const response = await withTransientAiRetry(
        () => api.chat(selected.id, nextMessages, selectedAIProvider),
        (message) =>
          say(
            `The AI request failed transiently (${message}). Retrying automatically…`,
          ),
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
      const finalMessage =
        cause instanceof Error
          ? cause.message
          : "Could not get an AI response.";
      setLastFailedChatRequest({ question, messages: nextMessages });
      // Retry and error reporting stay inside the chat panel; no alert modal.
      setChatMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: `Sorry, that failed: ${finalMessage}. Use the Retry button below to send the request again.`,
        },
      ]);
    } finally {
      chatBusyRef.current = false;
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
      <header className="sticky top-0 z-30 h-16 border-b border-slate-800 bg-slate-950 px-5 flex items-center justify-between">
        <BrandWordmark />
        <div className="flex gap-4 items-center text-sm">
          {(user as User).role === "ADMIN" && (
            <AppLink
              href="/admin"
              className="text-indigo-300 transition hover:text-white"
            >
              Admin
            </AppLink>
          )}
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

      <div className="flex-1 grid grid-cols-1 md:grid-cols-[260px_1fr] min-h-0">
        {/* ChatGPT-style chat history: every project is one saved conversation. */}
        <aside className="max-h-64 md:max-h-none border-b md:border-b-0 md:border-r border-slate-800 bg-slate-950/60 flex min-h-0 flex-col">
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
          <nav
            className="flex-1 space-y-1 overflow-auto px-2 pb-4"
            aria-label="Chat history"
          >
            {projects.map((project) => {
              const isActive = selected?.id === project.id;
              const actionDisabled =
                deletingProjectId !== null ||
                removingImportedProjectId !== null;
              return (
                <div
                  key={project.id}
                  className={`group rounded-lg transition ${
                    isActive ? "bg-slate-800" : "hover:bg-slate-900"
                  }`}
                >
                  {isActive && renamingProject ? (
                    <form
                      className="px-3 pb-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void renameSelectedProject();
                      }}
                    >
                      <input
                        autoFocus
                        aria-label="Chat name"
                        maxLength={120}
                        value={renameDraft}
                        onChange={(event) => setRenameDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            event.preventDefault();
                            setRenamingProject(false);
                          }
                        }}
                        disabled={renameSaving}
                        className="w-full rounded-md border border-slate-600 bg-slate-950 px-2 py-1.5 text-sm text-slate-200 outline-none focus:border-indigo-500 disabled:opacity-60"
                      />
                      <div className="mt-1 flex gap-1">
                        <button
                          type="submit"
                          disabled={renameSaving || !renameDraft.trim()}
                          className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-50"
                        >
                          {renameSaving ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          disabled={renameSaving}
                          onClick={() => setRenamingProject(false)}
                          className="rounded-md border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-slate-500 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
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
                        {project.status === "READY" ||
                        project.status === "DRAFT"
                          ? ""
                          : project.status}
                      </span>
                    </button>
                  )}
                  {isActive && !renamingProject && (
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
                        {deletingProjectId === project.id
                          ? "Deleting..."
                          : "Delete"}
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

        {/* Main: the AI chat runs here. */}
        <main className="min-w-0 flex min-h-0 flex-col">
          <div className="border-b border-slate-800 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="font-semibold">AI Assistant</div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!selected || chatBusyRef.current) return;
                    setChatMessages([]);
                    chatMessagesRef.current = [];
                    localStorage.removeItem(`codevia.chat.${selected.id}`);
                    setLastFailedChatRequest(null);
                  }}
                  disabled={!selected || chatBusy}
                  className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Clear chat
                </button>
                <button
                  type="button"
                  onClick={() => void loadWorkflowTemplates()}
                  disabled={!selected || workflowLoading || workflowRunning}
                  className="rounded-lg border border-emerald-500/40 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:border-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {workflowLoading ? "Loading..." : "Run workflow"}
                </button>
                <button
                  type="button"
                  onClick={() => setKnowledgeBaseOpen(true)}
                  disabled={!selected}
                  className="rounded-lg border border-indigo-500/40 px-2.5 py-1.5 text-xs font-medium text-indigo-200 hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Knowledge Base
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {selected
                ? `${selected.name} · Ask questions, or say “generate a todo app”, “modify the header”, or “review my code” to run the matching workflow.`
                : "Chat mode only: select or create a chat to begin."}
            </p>
            {workflowMenuOpen && (
              <div className="mt-3 flex flex-wrap gap-2">
                {workflowTemplates.map((workflow) => (
                  <button
                    key={workflow.id}
                    type="button"
                    disabled={workflowRunning || chatBusy}
                    title={workflow.description}
                    onClick={() =>
                      void runProjectWorkflow({
                        templateId: workflow.id,
                        name: workflow.name,
                      })
                    }
                    className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-left text-xs text-emerald-100 hover:border-emerald-400 disabled:opacity-50"
                  >
                    <span className="block font-medium">{workflow.name}</span>
                    <span className="mt-1 block max-w-xs text-[10px] text-slate-400">
                      {workflow.description}
                    </span>
                  </button>
                ))}
                {!workflowTemplates.length && (
                  <p className="text-xs text-slate-500">
                    No workflow templates are available.
                  </p>
                )}
              </div>
            )}
            {pendingWorkflowApproval && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2 text-xs text-amber-100">
                <span>
                  {pendingWorkflowApproval.name} is waiting at an approval step.
                </span>
                <button
                  type="button"
                  disabled={workflowRunning || chatBusy}
                  onClick={() =>
                    void runProjectWorkflow({
                      runId: pendingWorkflowApproval.runId,
                      approved: true,
                      name: pendingWorkflowApproval.name,
                    })
                  }
                  className="rounded-md bg-amber-500/20 px-2 py-1 font-medium hover:bg-amber-500/30 disabled:opacity-50"
                >
                  Approve and continue
                </button>
                <button
                  type="button"
                  onClick={() => setPendingWorkflowApproval(null)}
                  className="rounded-md px-2 py-1 text-slate-400 hover:text-white"
                >
                  Leave paused
                </button>
              </div>
            )}
            {isBusy && (
              <p className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                {activeOperation === "review"
                  ? "AI review is in progress. Please avoid submitting another operation for this chat."
                  : "Generation is in progress. Please avoid submitting another operation for this chat."}
              </p>
            )}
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
                {message.role === "assistant" ? (
                  <AssistantMarkdown content={message.content} />
                ) : (
                  <p className="whitespace-pre-wrap leading-6">
                    {message.content}
                  </p>
                )}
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
            <div ref={chatEndRef} />
            {chatBusy && (
              <p className="text-xs text-amber-300">
                Thinking about your question...
              </p>
            )}
            {lastFailedChatRequest && !chatBusy && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-200">
                <p>The last request failed.</p>
                <button
                  type="button"
                  onClick={() => {
                    const retryRequest = lastFailedChatRequest;
                    setLastFailedChatRequest(null);
                    void sendChatMessage(retryRequest);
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
                // Enter and Ctrl+Enter both send; Shift+Enter inserts a newline.
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendChatMessage();
                }
              }}
              disabled={!selected || chatBusy}
              maxLength={4000}
              rows={3}
              placeholder={
                selected
                  ? "e.g. generate a portfolio site, modify the header, or review the code… (Enter to send)"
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
        </main>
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
          canManage={user.role === "ADMIN"}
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
  const [adminTab, setAdminTab] = useState<
    | "users"
    | "rag"
    | "models"
    | "monitoring"
    | "skills"
    | "mcp"
    | "agents"
    | "workflows"
  >("users");
  const [search, setSearch] = useState("");
  const [adminMonitoring, setAdminMonitoring] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [adminSkills, setAdminSkills] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [mcpServers, setMcpServers] = useState<Array<Record<string, unknown>>>(
    [],
  );
  const [mcpTools, setMcpTools] = useState<Array<Record<string, unknown>>>([]);
  const [mcpExecutions, setMcpExecutions] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [mcpServerDraft, setMcpServerDraft] = useState({
    name: "",
    endpoint: "",
    description: "",
  });
  const [mcpToolPolicies, setMcpToolPolicies] = useState<
    Record<
      string,
      {
        action: string;
        enabled: boolean;
        userAllowed: boolean;
        userApproved: boolean;
        adminAllowed: boolean;
        adminApproved: boolean;
      }
    >
  >({});
  const [agentRoles, setAgentRoles] = useState<string[]>([]);
  const [agentRuns, setAgentRuns] = useState<Array<Record<string, unknown>>>(
    [],
  );
  const [workflowTemplates, setWorkflowTemplates] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [workflowRuns, setWorkflowRuns] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [allowedModels, setAllowedModels] = useState<
    Array<{
      id: string;
      name?: string;
      approved?: boolean;
      contextLength?: number | null;
      supportsPlainChat?: boolean;
      primary?: boolean;
      eligibility?: string;
    }>
  >([]);
  const [newModelId, setNewModelId] = useState("");
  const [modelFreeConfirmed, setModelFreeConfirmed] = useState(false);
  const [skillDraft, setSkillDraft] = useState({
    id: "",
    name: "",
    description: "",
    category: "universal",
    instructions: "",
    permissions: "",
    inputSchema: '{"type":"object","properties":{}}',
    outputSchema: '{"type":"object","properties":{}}',
  });
  const [savingSkill, setSavingSkill] = useState(false);
  const [savingMcp, setSavingMcp] = useState(false);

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

  function setMcpServerData(servers: Array<Record<string, unknown>>) {
    setMcpServers(servers);
    const tools = servers.flatMap(
      (server): Array<Record<string, unknown>> =>
        Array.isArray(server.tools)
          ? (server.tools as Array<Record<string, unknown>>).map((tool) => ({
              ...tool,
              serverId: server.id,
              serverName: server.name,
              serverEnabled: server.enabled,
            }))
          : [],
    );
    setMcpTools(tools);
    setMcpToolPolicies(
      Object.fromEntries(
        tools.map((tool) => {
          const permissions = Array.isArray(tool.permissions)
            ? (tool.permissions as Array<Record<string, unknown>>)
            : [];
          const userPermission = permissions.find(
            (item) => item.role === "USER",
          );
          const adminPermission = permissions.find(
            (item) => item.role === "ADMIN",
          );
          return [
            String(tool.id),
            {
              action: String(tool.action ?? "unclassified"),
              enabled: tool.enabled === true,
              userAllowed: userPermission?.allowed === true,
              userApproved: userPermission?.approved === true,
              adminAllowed: adminPermission?.allowed === true,
              adminApproved: adminPermission?.approved === true,
            },
          ];
        }),
      ),
    );
  }

  async function reloadMcp() {
    const [servers, executions] = await Promise.all([
      api.adminMcpServers(),
      api.mcpExecutions(),
    ]);
    setMcpServerData(servers.servers);
    setMcpExecutions(executions.executions);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadAdminControls() {
      try {
        if (adminTab === "monitoring") {
          const response = await api.adminMonitoring();
          if (!cancelled) setAdminMonitoring(response.monitoring);
        } else if (adminTab === "models") {
          const response = await api.adminAllowedModels();
          if (!cancelled) setAllowedModels(response.models);
        } else if (adminTab === "skills") {
          const response = await api.adminSkills();
          if (!cancelled) setAdminSkills(response.skills);
        } else if (adminTab === "mcp") {
          const [servers, executions] = await Promise.all([
            api.adminMcpServers(),
            api.mcpExecutions(),
          ]);
          if (!cancelled) {
            setMcpServerData(servers.servers);
            setMcpExecutions(executions.executions);
          }
        } else if (adminTab === "agents") {
          const [roles, runs] = await Promise.all([
            api.agentRoles(),
            api.agentRuns(),
          ]);
          if (!cancelled) {
            setAgentRoles(roles.roles);
            setAgentRuns(runs.runs);
          }
        } else if (adminTab === "workflows") {
          const templates = await api.workflowTemplates();
          if (!cancelled) setWorkflowTemplates(templates.workflows);
          try {
            const runs = await api.workflowRuns();
            if (!cancelled) setWorkflowRuns(runs.runs);
          } catch (cause) {
            if (!cancelled) {
              setWorkflowRuns([]);
              setErrorText(
                cause instanceof Error
                  ? `Templates are available, but workflow history could not be loaded: ${cause.message}`
                  : "Templates are available, but workflow history could not be loaded.",
              );
            }
          }
        }
      } catch (cause) {
        if (!cancelled) {
          setErrorText(
            cause instanceof Error
              ? cause.message
              : "Could not load admin controls",
          );
        }
      }
    }
    void loadAdminControls();
    return () => {
      cancelled = true;
    };
  }, [adminTab]);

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

  async function registerModel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = newModelId.trim();
    if (!id || !modelFreeConfirmed) return;
    setBusyId("model");
    try {
      await api.adminApproveModel({
        id,
        provider: "OpenRouter",
        promptPricePerMillion: 0,
        completionPricePerMillion: 0,
        verifiedFree: true,
      });
      const response = await api.adminAllowedModels();
      setAllowedModels(response.models);
      setNewModelId("");
      setModelFreeConfirmed(false);
      setErrorText(null);
    } catch (cause) {
      setErrorText(
        cause instanceof Error ? cause.message : "Could not register model",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function registerSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingSkill(true);
    try {
      const inputSchema = JSON.parse(skillDraft.inputSchema);
      const outputSchema = JSON.parse(skillDraft.outputSchema);
      const permissions = skillDraft.permissions
        .split(",")
        .map((permission) => permission.trim())
        .filter(Boolean);
      const response = await api.adminRegisterSkill({
        id: skillDraft.id.trim(),
        name: skillDraft.name.trim(),
        description: skillDraft.description.trim(),
        category: skillDraft.category,
        instructions: skillDraft.instructions.trim(),
        inputSchema,
        outputSchema,
        permissions,
        version: 1,
        enabled: true,
      });
      setAdminSkills((current) => [
        ...current.filter((skill) => skill.id !== response.skill.id),
        response.skill,
      ]);
      setSkillDraft({
        id: "",
        name: "",
        description: "",
        category: "universal",
        instructions: "",
        permissions: "",
        inputSchema: '{"type":"object","properties":{}}',
        outputSchema: '{"type":"object","properties":{}}',
      });
      setErrorText(null);
    } catch (cause) {
      setErrorText(
        cause instanceof Error ? cause.message : "Could not register skill",
      );
    } finally {
      setSavingSkill(false);
    }
  }

  async function registerMcpServer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingMcp(true);
    try {
      await api.adminCreateMcpServer({
        name: mcpServerDraft.name.trim(),
        endpoint: mcpServerDraft.endpoint.trim(),
        description: mcpServerDraft.description.trim(),
      });
      setMcpServerDraft({ name: "", endpoint: "", description: "" });
      await reloadMcp();
      setErrorText(null);
    } catch (cause) {
      setErrorText(
        cause instanceof Error
          ? cause.message
          : "Could not register MCP server",
      );
    } finally {
      setSavingMcp(false);
    }
  }

  async function syncMcpServer(id: string) {
    setBusyId(`mcp-sync-${id}`);
    try {
      await api.adminSyncMcpServer(id);
      await reloadMcp();
      setErrorText(null);
    } catch (cause) {
      setErrorText(
        cause instanceof Error ? cause.message : "Could not sync MCP tools",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function setMcpServerEnabled(id: string, enabled: boolean) {
    setBusyId(`mcp-server-${id}`);
    try {
      await api.adminSetMcpServerEnabled(id, enabled);
      await reloadMcp();
      setErrorText(null);
    } catch (cause) {
      setErrorText(
        cause instanceof Error ? cause.message : "Could not update MCP server",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function saveMcpToolPolicy(toolId: string) {
    const policy = mcpToolPolicies[toolId];
    if (!policy || !["read", "write", "destructive"].includes(policy.action))
      return;
    setBusyId(`mcp-tool-${toolId}`);
    try {
      await api.adminUpdateMcpToolPolicy(toolId, {
        action: policy.action as "read" | "write" | "destructive",
        enabled: policy.enabled,
        permissions: [
          {
            role: "USER",
            allowed: policy.userAllowed,
            approved: policy.userApproved,
          },
          {
            role: "ADMIN",
            allowed: policy.adminAllowed,
            approved: policy.adminApproved,
          },
        ],
      });
      await reloadMcp();
      setErrorText(null);
    } catch (cause) {
      setErrorText(
        cause instanceof Error
          ? cause.message
          : "Could not update MCP tool policy",
      );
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
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 px-6 py-4 flex items-center justify-between gap-4">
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
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              ["users", "Users"],
              ["rag", "RAG"],
              ["models", "Models"],
              ["monitoring", "Monitoring"],
              ["skills", "Skills"],
              ["mcp", "MCP"],
              ["agents", "Agents"],
              ["workflows", "Workflows"],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              className={
                adminTab === tab
                  ? "rounded border border-indigo-500/60 bg-indigo-950/40 px-3 py-1.5 text-sm"
                  : "rounded border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"
              }
              onClick={() => setAdminTab(tab)}
            >
              {label}
            </button>
          ))}
        </div>
        {adminTab === "rag" ? (
          <AdminRagPanel />
        ) : adminTab === "models" ? (
          <section className="space-y-4">
            {errorText && (
              <p
                role="alert"
                className="rounded border border-red-800 px-4 py-3 text-sm text-red-200"
              >
                {errorText}
              </p>
            )}
            <div className="rounded border border-slate-800 p-4">
              <h2 className="font-semibold">Free OpenRouter models</h2>
              <p className="mt-1 text-sm text-slate-400">
                The list below comes live from the OpenRouter catalog: every
                model with verified $0 input/output pricing is selectable
                automatically. Mark entries are additional approvals saved in
                the database. Approve an extra model only after verifying its
                permanent free tier.
              </p>
            </div>
            <form
              onSubmit={registerModel}
              className="space-y-3 rounded border border-slate-800 p-4"
            >
              <label className="block text-sm">
                OpenRouter model ID
                <input
                  required
                  value={newModelId}
                  onChange={(event) => setNewModelId(event.target.value)}
                  placeholder="provider/model-name:free"
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 font-mono"
                />
              </label>
              <label className="flex items-start gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={modelFreeConfirmed}
                  onChange={(event) =>
                    setModelFreeConfirmed(event.target.checked)
                  }
                  className="mt-1"
                />
                I verified this model is permanently free and both input and
                output prices are $0.
              </label>
              <button
                type="submit"
                disabled={
                  !newModelId.trim() ||
                  !modelFreeConfirmed ||
                  busyId === "model"
                }
                className="rounded bg-indigo-600 px-4 py-2 text-sm font-medium disabled:opacity-50"
              >
                {busyId === "model" ? "Saving..." : "Approve model"}
              </button>
            </form>
            {allowedModels.map((model) => (
              <article
                key={model.id}
                className="rounded border border-slate-800 bg-slate-900/40 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm text-indigo-300">
                    {model.id}
                  </span>
                  {model.primary && (
                    <span className="rounded bg-emerald-900/60 px-2 py-0.5 text-xs font-medium text-emerald-300">
                      Primary pick
                    </span>
                  )}
                  {model.supportsPlainChat === false && (
                    <span className="rounded bg-amber-900/60 px-2 py-0.5 text-xs text-amber-300">
                      Not chat-safe
                    </span>
                  )}
                </div>
                {model.name && model.name !== model.id && (
                  <div className="mt-1 text-xs text-slate-300">{model.name}</div>
                )}
                <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-400">
                  <span>
                    Context:{" "}
                    {model.contextLength
                      ? model.contextLength.toLocaleString()
                      : "Unknown"}
                  </span>
                  <span>
                    Status: {model.eligibility ?? (model.approved ? "approved" : "unknown")}
                  </span>
                </div>
              </article>
            ))}
            {!allowedModels.length && (
              <p className="text-sm text-slate-400">
                Loading the live free-model catalog… If this stays empty, the
                OpenRouter catalog could not be reached.
              </p>
            )}
          </section>
        ) : adminTab === "monitoring" ? (
          <section className="space-y-4">
            {errorText && (
              <p className="rounded border border-red-800 px-4 py-3 text-sm text-red-200">
                {errorText}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-8">
              {[
                ["Status", adminMonitoring?.status ?? "Loading"],
                ["Window", adminMonitoring?.window ?? "24h"],
                [
                  "AI requests",
                  adminMonitoring?.aiRequests24h ?? "Unavailable",
                ],
                ["AI errors", adminMonitoring?.aiErrors24h ?? "Unavailable"],
                [
                  "Workflow runs",
                  adminMonitoring?.workflowRuns ?? "Unavailable",
                ],
                ["Memories", adminMonitoring?.memories ?? "Unavailable"],
                ["Tokens (24h)", adminMonitoring?.tokens24h ?? "Unavailable"],
                [
                  "Embedding items (24h)",
                  adminMonitoring?.embeddingItems24h ?? "Unavailable",
                ],
              ].map(([label, value]) => (
                <StatCard
                  key={String(label)}
                  label={String(label)}
                  value={
                    typeof value === "string" || typeof value === "number"
                      ? value
                      : String(value ?? "")
                  }
                />
              ))}
            </div>
            {adminMonitoring?.status === "degraded" && (
              <p className="rounded border border-amber-800 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
                Some monitoring data is unavailable or AI errors were detected.
                Review the warnings and provider configuration.
              </p>
            )}
            {Array.isArray(adminMonitoring?.warnings) &&
              (adminMonitoring.warnings as string[]).map((warning) => (
                <p
                  key={warning}
                  className="rounded border border-amber-800 bg-amber-950/30 px-4 py-3 text-sm text-amber-200"
                >
                  {warning}
                </p>
              ))}
            {Array.isArray(adminMonitoring?.providerHealth) && (
              <div className="rounded border border-slate-800 p-4">
                <h2 className="mb-3 font-semibold">Latest provider health</h2>
                {(
                  adminMonitoring.providerHealth as Array<
                    Record<string, unknown>
                  >
                ).map((provider) => (
                  <div
                    key={String(provider.provider)}
                    className="flex justify-between gap-3 border-t border-slate-800 py-2 text-sm"
                  >
                    <span>{String(provider.provider)}</span>
                    <span
                      className={
                        provider.status === "healthy"
                          ? "text-emerald-300"
                          : "text-amber-300"
                      }
                    >
                      {String(provider.status)}
                      {typeof provider.latencyMs === "number"
                        ? ` · ${provider.latencyMs} ms`
                        : ""}
                    </span>
                  </div>
                ))}
                {!adminMonitoring.providerHealth.length && (
                  <p className="text-sm text-slate-400">
                    No provider requests have been recorded yet.
                  </p>
                )}
              </div>
            )}
          </section>
        ) : adminTab === "skills" ? (
          <section className="space-y-3">
            {errorText && (
              <p
                role="alert"
                className="rounded border border-red-800 px-4 py-3 text-sm text-red-200"
              >
                {errorText}
              </p>
            )}
            <form
              onSubmit={registerSkill}
              className="grid gap-3 rounded border border-slate-800 p-4 md:grid-cols-2"
            >
              <h2 className="font-semibold md:col-span-2">Register a skill</h2>
              <label className="text-sm">
                ID
                <input
                  required
                  value={skillDraft.id}
                  onChange={(event) =>
                    setSkillDraft({ ...skillDraft, id: event.target.value })
                  }
                  placeholder="my-custom-skill"
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Name
                <input
                  required
                  value={skillDraft.name}
                  onChange={(event) =>
                    setSkillDraft({ ...skillDraft, name: event.target.value })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Category
                <select
                  value={skillDraft.category}
                  onChange={(event) =>
                    setSkillDraft({
                      ...skillDraft,
                      category: event.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                >
                  <option value="universal">Universal</option>
                  <option value="language">Language</option>
                  <option value="framework">Framework</option>
                </select>
              </label>
              <label className="text-sm">
                Description
                <input
                  required
                  value={skillDraft.description}
                  onChange={(event) =>
                    setSkillDraft({
                      ...skillDraft,
                      description: event.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                />
              </label>
              <label className="text-sm md:col-span-2">
                Instructions
                <textarea
                  required
                  rows={3}
                  value={skillDraft.instructions}
                  onChange={(event) =>
                    setSkillDraft({
                      ...skillDraft,
                      instructions: event.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Permissions (comma-separated)
                <input
                  value={skillDraft.permissions}
                  onChange={(event) =>
                    setSkillDraft({
                      ...skillDraft,
                      permissions: event.target.value,
                    })
                  }
                  placeholder="project.read"
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2"
                />
              </label>
              <label className="text-sm">
                Input JSON Schema
                <textarea
                  rows={3}
                  value={skillDraft.inputSchema}
                  onChange={(event) =>
                    setSkillDraft({
                      ...skillDraft,
                      inputSchema: event.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs"
                />
              </label>
              <label className="text-sm">
                Output JSON Schema
                <textarea
                  rows={3}
                  value={skillDraft.outputSchema}
                  onChange={(event) =>
                    setSkillDraft({
                      ...skillDraft,
                      outputSchema: event.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs"
                />
              </label>
              <button
                type="submit"
                disabled={savingSkill}
                className="w-fit rounded bg-indigo-600 px-4 py-2 text-sm font-medium disabled:opacity-50"
              >
                {savingSkill ? "Saving..." : "Register skill"}
              </button>
            </form>
            {adminSkills.map((skill) => (
              <article
                key={String(skill.id)}
                className="rounded border border-slate-800 bg-slate-900/40 p-4"
              >
                <h2 className="font-medium">{String(skill.name)}</h2>
                <p className="mt-1 text-xs text-slate-400">
                  {String(skill.description ?? "")}
                </p>
                <p className="mt-2 font-mono text-xs text-indigo-300">
                  {String(skill.id)} · v{String(skill.version ?? 1)}
                </p>
              </article>
            ))}
            {!adminSkills.length && (
              <p className="text-sm text-slate-400">
                No published skills are registered.
              </p>
            )}
          </section>
        ) : adminTab === "mcp" ? (
          <section className="space-y-4">
            {errorText && (
              <p
                role="alert"
                className="rounded border border-red-800 px-4 py-3 text-sm text-red-200"
              >
                {errorText}
              </p>
            )}
            <form
              onSubmit={registerMcpServer}
              className="grid gap-3 rounded border border-slate-800 p-4 md:grid-cols-2"
            >
              <h2 className="font-semibold md:col-span-2">
                Register streamable HTTP MCP server
              </h2>
              <p className="text-xs text-slate-400 md:col-span-2">
                Use a public HTTPS endpoint. Discovered tools stay disabled
                until an administrator classifies them and grants role
                permissions.
              </p>
              <input
                required
                value={mcpServerDraft.name}
                onChange={(event) =>
                  setMcpServerDraft({
                    ...mcpServerDraft,
                    name: event.target.value,
                  })
                }
                placeholder="server-name"
                maxLength={64}
                className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
              />
              <input
                required
                type="url"
                value={mcpServerDraft.endpoint}
                onChange={(event) =>
                  setMcpServerDraft({
                    ...mcpServerDraft,
                    endpoint: event.target.value,
                  })
                }
                placeholder="https://mcp.example.com/api"
                maxLength={2048}
                className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
              />
              <input
                value={mcpServerDraft.description}
                onChange={(event) =>
                  setMcpServerDraft({
                    ...mcpServerDraft,
                    description: event.target.value,
                  })
                }
                placeholder="Description (optional)"
                maxLength={500}
                className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm md:col-span-2"
              />
              <button
                type="submit"
                disabled={savingMcp}
                className="w-fit rounded bg-indigo-600 px-4 py-2 text-sm disabled:opacity-50"
              >
                {savingMcp ? "Connecting..." : "Connect and discover tools"}
              </button>
            </form>

            {mcpServers.map((server) => {
              const serverTools = mcpTools.filter(
                (tool) => tool.serverId === server.id,
              );
              return (
                <article
                  key={String(server.id)}
                  className="space-y-3 rounded border border-slate-800 p-4"
                >
                  <header className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-semibold">{String(server.name)}</h2>
                      <p className="text-xs text-slate-400">
                        {String(server.endpoint ?? "")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={server.enabled === true}
                          disabled={
                            busyId === `mcp-server-${String(server.id)}`
                          }
                          onChange={(event) =>
                            void setMcpServerEnabled(
                              String(server.id),
                              event.target.checked,
                            )
                          }
                        />
                        Server enabled
                      </label>
                      <button
                        type="button"
                        disabled={busyId === `mcp-sync-${String(server.id)}`}
                        onClick={() => void syncMcpServer(String(server.id))}
                        className="rounded border border-slate-700 px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        {busyId === `mcp-sync-${String(server.id)}`
                          ? "Syncing..."
                          : "Sync tools"}
                      </button>
                    </div>
                  </header>
                  {!serverTools.length && (
                    <p className="text-xs text-slate-500">
                      No tools discovered.
                    </p>
                  )}
                  {serverTools.map((tool) => {
                    const policy = mcpToolPolicies[String(tool.id)];
                    if (!policy) return null;
                    const setPolicy = (patch: Partial<typeof policy>) =>
                      setMcpToolPolicies((current) => ({
                        ...current,
                        [String(tool.id)]: { ...policy, ...patch },
                      }));
                    return (
                      <div
                        key={String(tool.id)}
                        className="grid gap-3 rounded border border-slate-800 bg-slate-900/40 p-3 md:grid-cols-2"
                      >
                        <div className="md:col-span-2">
                          <div className="font-mono text-sm">
                            {String(tool.name)}
                          </div>
                          <p className="text-xs text-slate-400">
                            {String(tool.description ?? "")}
                          </p>
                        </div>
                        <label className="text-xs">
                          Risk class
                          <select
                            value={policy.action}
                            onChange={(event) =>
                              setPolicy({ action: event.target.value })
                            }
                            className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
                          >
                            <option value="unclassified">
                              Unclassified (blocked)
                            </option>
                            <option value="read">Read</option>
                            <option value="write">Write</option>
                            <option value="destructive">Destructive</option>
                          </select>
                        </label>
                        <label className="flex items-center gap-2 self-end text-xs">
                          <input
                            type="checkbox"
                            checked={policy.enabled}
                            disabled={policy.action === "unclassified"}
                            onChange={(event) =>
                              setPolicy({ enabled: event.target.checked })
                            }
                          />
                          Tool enabled
                        </label>
                        {(["USER", "ADMIN"] as const).map((role) => {
                          const allowedKey =
                            role === "USER" ? "userAllowed" : "adminAllowed";
                          const approvedKey =
                            role === "USER" ? "userApproved" : "adminApproved";
                          return (
                            <div
                              key={role}
                              className="flex flex-wrap gap-4 text-xs"
                            >
                              <label className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={policy[allowedKey]}
                                  onChange={(event) =>
                                    setPolicy({
                                      [allowedKey]: event.target.checked,
                                    })
                                  }
                                />
                                Allow {role}
                              </label>
                              <label className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={policy[approvedKey]}
                                  disabled={
                                    !policy[allowedKey] ||
                                    policy.action !== "destructive"
                                  }
                                  onChange={(event) =>
                                    setPolicy({
                                      [approvedKey]: event.target.checked,
                                    })
                                  }
                                />
                                Pre-authorize {role}
                              </label>
                            </div>
                          );
                        })}
                        <button
                          type="button"
                          disabled={
                            policy.action === "unclassified" ||
                            busyId === `mcp-tool-${String(tool.id)}`
                          }
                          onClick={() =>
                            void saveMcpToolPolicy(String(tool.id))
                          }
                          className="w-fit rounded bg-indigo-700 px-3 py-1.5 text-xs disabled:opacity-50"
                        >
                          Save tool policy
                        </button>
                      </div>
                    );
                  })}
                </article>
              );
            })}

            <div className="rounded border border-slate-800 p-4">
              <h2 className="mb-3 font-semibold">Execution audit</h2>
              {mcpExecutions.map((execution) => (
                <div
                  key={String(execution.id)}
                  className="border-t border-slate-800 py-3 text-xs"
                >
                  {String(
                    (execution.server as Record<string, unknown> | undefined)
                      ?.name ?? "server",
                  )}{" "}
                  /{" "}
                  {String(
                    (execution.tool as Record<string, unknown> | undefined)
                      ?.name ?? "tool",
                  )}{" "}
                  · {String(execution.status)} · approval{" "}
                  {execution.approved ? "recorded" : "not recorded"}
                </div>
              ))}
              {!mcpExecutions.length && (
                <p className="text-sm text-slate-400">
                  No MCP executions recorded.
                </p>
              )}
            </div>
          </section>
        ) : adminTab === "agents" ? (
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded border border-slate-800 p-4">
              <h2 className="mb-3 font-semibold">Agent roles</h2>
              <div className="flex flex-wrap gap-2">
                {agentRoles.map((role) => (
                  <span
                    key={role}
                    className="rounded-full border border-slate-700 px-3 py-1 text-xs"
                  >
                    {role}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded border border-slate-800 p-4">
              <h2 className="mb-3 font-semibold">Recent runs</h2>
              {agentRuns.map((run) => (
                <div
                  key={String(run.id)}
                  className="border-t border-slate-800 py-3 text-xs"
                >
                  {String(run.role)} · {String(run.status)}
                </div>
              ))}
              {!agentRuns.length && (
                <p className="text-sm text-slate-400">
                  No agent runs recorded.
                </p>
              )}
            </div>
          </section>
        ) : adminTab === "workflows" ? (
          <section className="grid gap-4 lg:grid-cols-2">
            {errorText && (
              <p
                role="alert"
                className="rounded border border-amber-800 px-4 py-3 text-sm text-amber-200 lg:col-span-2"
              >
                {errorText}
              </p>
            )}
            <div className="rounded border border-slate-800 p-4">
              <h2 className="mb-3 font-semibold">Templates</h2>
              {workflowTemplates.map((workflow) => (
                <div
                  key={String(workflow.id)}
                  className="border-t border-slate-800 py-3"
                >
                  <div className="text-sm font-medium">
                    {String(workflow.name)}
                  </div>
                  <div className="text-xs text-slate-400">
                    {String(workflow.description ?? "")}
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded border border-slate-800 p-4">
              <h2 className="mb-3 font-semibold">Recent runs</h2>
              {workflowRuns.map((run) => (
                <div
                  key={String(run.id)}
                  className="border-t border-slate-800 py-3 text-xs"
                >
                  {String(run.workflowId)} · {String(run.status)}
                </div>
              ))}
              {!workflowRuns.length && (
                <p className="text-sm text-slate-400">
                  No workflow runs recorded.
                </p>
              )}
            </div>
          </section>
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
                <StatCard
                  label="Active sessions"
                  value={stats.activeSessions}
                />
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
                              item.isBlocked
                                ? "text-red-300"
                                : "text-emerald-300"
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
                                  role:
                                    item.role === "ADMIN" ? "USER" : "ADMIN",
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

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded border border-slate-800 bg-slate-900 px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className="text-xl font-semibold">{value}</div>
    </div>
  );
}

function ExtensionPairing({ code }: { code: string }) {
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .approvePairing(code)
      .then(() => {
        if (active) setConnected(true);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not connect VS Code to your Codevia AI account.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [code]);

  if (error) {
    return (
      <main className="min-h-screen grid place-items-center bg-slate-950 p-6 text-slate-200">
        <section className="max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <h1 className="text-lg font-semibold">Could not connect VS Code</h1>
          <p className="mt-2 text-sm text-slate-400">{error}</p>
          <a
            href="/"
            className="mt-5 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Go to Codevia AI
          </a>
        </section>
      </main>
    );
  }

  if (connected) {
    return (
      <main className="min-h-screen grid place-items-center bg-slate-950 p-6 text-slate-200">
        <section
          className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center"
          role="status"
          aria-live="polite"
        >
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-400/10 text-3xl text-emerald-300">
            ✓
          </div>
          <h1 className="mt-5 text-xl font-semibold">
            Authentication successful
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            VS Code is now connected to your Codevia AI account. You can close
            this tab and return to VS Code.
          </p>
        </section>
      </main>
    );
  }

  return (
    <div
      className="min-h-screen grid place-items-center bg-slate-950 text-slate-200"
      role="status"
      aria-live="polite"
    >
      <span className="api-loading-spinner mr-3" aria-hidden="true" />
      Connecting VS Code…
    </div>
  );
}

function ExtensionVerification({ returnTo }: { returnTo: string }) {
  const [signingIn, setSigningIn] = useState(false);

  return (
    <main className="min-h-screen grid place-items-center bg-slate-950 p-6 text-slate-200">
      <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl shadow-black/30">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-indigo-400/10 text-2xl text-indigo-300">
          &lt;/&gt;
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">
          VS Code extension verification
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-white">
          Connect Codevia AI to VS Code
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Sign in with GitHub to verify your account and securely approve the
          Codevia AI extension connection. You'll return here to finish
          verification.
        </p>
        <button
          type="button"
          onClick={() => {
            if (signingIn) return;
            setSigningIn(true);
            api.login(returnTo);
          }}
          disabled={signingIn}
          aria-busy={signingIn}
          className="mt-7 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-wait disabled:opacity-75"
        >
          {signingIn && (
            <span className="api-loading-spinner" aria-hidden="true" />
          )}
          {signingIn ? "Connecting to GitHub..." : "Verify with GitHub"}
        </button>
        <p className="mt-5 text-xs text-slate-500">
          This only connects your account to the VS Code extension.
        </p>
      </section>
    </main>
  );
}

function RedirectHome() {
  useEffect(() => {
    window.location.replace("/");
  }, []);
  return null;
}

// Resolve the current session before rendering either the login or project UI.
function Root() {
  const [pathname, setPathname] = useState(
    window.location.pathname.replace(/\/+$/, "") || "/",
  );
  const isPublicGuide = pathname === "/guide";
  const isLanguagesPage = pathname === "/languages";
  const isGuestChatPage = pathname === "/guest-chat";
  const isAdminPage = pathname === "/admin";
  const pairingCode =
    pathname === "/connect"
      ? new URLSearchParams(window.location.search).get("code")
      : null;
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!pairingCode) return;
    const previousTitle = document.title;
    document.title = "Codevia AI Extension Verification";
    return () => {
      document.title = previousTitle;
    };
  }, [pairingCode]);
  useEffect(() => {
    function syncPathname() {
      setPathname(window.location.pathname.replace(/\/+$/, "") || "/");
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    window.addEventListener("popstate", syncPathname);
    return () => window.removeEventListener("popstate", syncPathname);
  }, []);
  useEffect(() => {
    if (isPublicGuide || isLanguagesPage || isGuestChatPage) return;
    // Resolve authentication once; the router sends expired sessions back to login.
    // A failed session lookup is treated as signed out, while loading always completes.
    api
      .me()
      .then((response) => setUser(response.user))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isPublicGuide, isLanguagesPage, isGuestChatPage]);
  if (isLanguagesPage) return <SupportedLanguagesPage />;
  if (isGuestChatPage) return <GuestChatPage />;
  if (pathname === "/connect" && !pairingCode) return <RedirectHome />;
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
  if (pairingCode) {
    return user ? (
      <ExtensionPairing code={pairingCode} />
    ) : (
      <ExtensionVerification
        returnTo={`${window.location.pathname}${window.location.search}`}
      />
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

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Codevia AI root element was not found");
const rootContainer = globalThis as typeof globalThis & {
  __codeviaRoot?: ReturnType<typeof createRoot>;
};
const root = rootContainer.__codeviaRoot ?? createRoot(rootElement);
rootContainer.__codeviaRoot = root;
root.render(<Root />);
