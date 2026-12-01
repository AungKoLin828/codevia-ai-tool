/**
 * Language adapter registry. Adapters self-register at module load; the
 * AI orchestration core and code-intelligence consumers depend only on
 * this registry, never on a specific adapter implementation.
 */
import type { LanguageAdapter } from "./language-adapter.interface.js";
import { JavaAdapter } from "../java/java.adapter.js";
import { JavaScriptAdapter } from "../javascript/javascript.adapter.js";
import { TypeScriptAdapter } from "../typescript/typescript.adapter.js";
import { PythonAdapter } from "../python/python.adapter.js";
import { CAdapter } from "../csharp/csharp.adapter.js";
import { PHPAdapter } from "../php/php.adapter.js";
import { SQLAdapter } from "../sql/sql.adapter.js";
import { HTMLAdapter } from "../html/html.adapter.js";
import { CSSAdapter } from "../css/css.adapter.js";

const adapters: LanguageAdapter[] = [];

/** Register an adapter. Later registrations win for the same language. */
export function registerLanguageAdapter(adapter: LanguageAdapter): void {
  const existing = adapters.findIndex((item) => item.language === adapter.language);
  if (existing >= 0) adapters.splice(existing, 1);
  adapters.push(adapter);
}

/** All registered adapters in registration order. */
export function languageAdapters(): readonly LanguageAdapter[] {
  return adapters;
}

/** Look up an adapter by its language identifier. */
export function adapterForLanguage(language: string): LanguageAdapter | undefined {
  return adapters.find((adapter) => adapter.language === language);
}

// Default registration: the initial supported language set.
registerLanguageAdapter(new JavaAdapter());
registerLanguageAdapter(new JavaScriptAdapter());
registerLanguageAdapter(new TypeScriptAdapter());
registerLanguageAdapter(new PythonAdapter());
registerLanguageAdapter(new CAdapter());
registerLanguageAdapter(new PHPAdapter());
registerLanguageAdapter(new SQLAdapter());
registerLanguageAdapter(new HTMLAdapter());
registerLanguageAdapter(new CSSAdapter());
