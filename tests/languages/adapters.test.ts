import assert from "node:assert/strict";
import test from "node:test";
import {
  languageAdapters,
  adapterForLanguage,
  detectLanguage,
} from "../../packages/code-intelligence/index.js";

test("registers adapters for all nine initial technologies", () => {
  const languages = languageAdapters().map((adapter) => adapter.language);
  for (const language of [
    "java",
    "javascript",
    "typescript",
    "python",
    "csharp",
    "php",
    "sql",
    "html",
    "css",
  ]) {
    assert.ok(languages.includes(language), `missing ${language}`);
  }
});

test("each adapter detects its own files", () => {
  for (const adapter of languageAdapters()) {
    const hint = adapter.fileHints[0];
    if (!hint) continue;
    assert.equal(
      adapter.detect(`src/example${hint.extension}`, ""),
      true,
      `${adapter.language} should detect ${hint.extension}`,
    );
    assert.equal(
      adapter.detect("src/example.unknownext", ""),
      false,
      `${adapter.language} should not detect unknown extensions`,
    );
  }
});

test("detectLanguage resolves through the registry", () => {
  assert.equal(detectLanguage("a/Main.java", "", languageAdapters()).language, "java");
  assert.equal(detectLanguage("a/app.py", "", languageAdapters()).language, "python");
  assert.equal(detectLanguage("a/query.sql", "", languageAdapters()).language, "sql");
  assert.equal(detectLanguage("a/style.css", "", languageAdapters()).language, "css");
  assert.equal(detectLanguage("a/blob.xyz", "", languageAdapters()).language, "unknown");
});

test("adapterForLanguage returns the matching adapter", () => {
  assert.equal(adapterForLanguage("typescript")?.language, "typescript");
  assert.equal(adapterForLanguage("cobol"), undefined);
});
