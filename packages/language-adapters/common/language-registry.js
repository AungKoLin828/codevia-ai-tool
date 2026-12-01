import { JavaAdapter } from "../java/java.adapter.js";
import { JavaScriptAdapter } from "../javascript/javascript.adapter.js";
import { TypeScriptAdapter } from "../typescript/typescript.adapter.js";
import { PythonAdapter } from "../python/python.adapter.js";
import { CAdapter } from "../csharp/csharp.adapter.js";
import { PHPAdapter } from "../php/php.adapter.js";
import { SQLAdapter } from "../sql/sql.adapter.js";
import { HTMLAdapter } from "../html/html.adapter.js";
import { CSSAdapter } from "../css/css.adapter.js";
const adapters = [];
/** Register an adapter. Later registrations win for the same language. */
export function registerLanguageAdapter(adapter) {
    const existing = adapters.findIndex((item) => item.language === adapter.language);
    if (existing >= 0)
        adapters.splice(existing, 1);
    adapters.push(adapter);
}
/** All registered adapters in registration order. */
export function languageAdapters() {
    return adapters;
}
/** Look up an adapter by its language identifier. */
export function adapterForLanguage(language) {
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
