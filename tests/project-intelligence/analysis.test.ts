import assert from "node:assert/strict";
import test from "node:test";
import { analyzeProject } from "../../packages/project-intelligence/index.js";
import { detectFrameworks, detectRuntime } from "../../packages/project-intelligence/discovery/project-detector.js";

test("detects react + node runtime from package.json", () => {
  const frameworks = detectFrameworks([
    {
      path: "package.json",
      content: '{"dependencies": {"react": "19.0.0", "react-dom": "19.0.0"}}',
    },
  ]);
  assert.ok(frameworks.includes("react"));
  const runtime = detectRuntime([{ path: "package.json", content: "{}" }]);
  assert.equal(runtime, "node");
});

test("detects spring boot from pom.xml", () => {
  const frameworks = detectFrameworks([
    {
      path: "pom.xml",
      content: "<artifactId>spring-boot-starter-web</artifactId>",
    },
  ]);
  assert.ok(frameworks.includes("spring-boot"));
});

test("detects django from requirements.txt", () => {
  const frameworks = detectFrameworks([
    { path: "requirements.txt", content: "django==5.0\n" },
  ]);
  assert.ok(frameworks.includes("django"));
});

test("analyzeProject summarizes a mixed-language snapshot", () => {
  const summary = analyzeProject("demo", [
    { path: "package.json", content: '{"dependencies": {"react": "19.0.0"}, "scripts": {}}' },
    { path: "src/App.tsx", content: "export interface Props {}\nexport function App() {}\n" },
    { path: "src/utils.js", content: "function helper() {}\n" },
    { path: "db/schema.sql", content: "CREATE TABLE users (id int);" },
  ]);
  assert.equal(summary.name, "demo");
  assert.equal(summary.runtime, "node");
  assert.ok(summary.frameworks.includes("react"));
  assert.ok(summary.languages["typescript"] >= 1);
  assert.ok(summary.languages["javascript"] >= 1);
  assert.ok(summary.languages["sql"] >= 1);
  assert.ok(summary.dependencies.some((d) => d.name === "react"));
  assert.ok(summary.files.some((f) => f.symbols.some((s) => s.name === "App")));
  assert.ok(summary.files.some((f) => f.symbols.some((s) => s.name === "users")));
});

test("analyzeProject respects the file cap", () => {
  const files = Array.from({ length: 500 }, (_, index) => ({
    path: `src/f${index}.js`,
    content: "function f() {}",
  }));
  const summary = analyzeProject("big", files);
  assert.ok(summary.files.length <= 400);
});
