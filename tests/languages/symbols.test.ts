import assert from "node:assert/strict";
import test from "node:test";
import { adapterForLanguage } from "../../packages/code-intelligence/index.js";

test("typescript adapter extracts interfaces, types and functions", () => {
  const adapter = adapterForLanguage("typescript");
  assert.ok(adapter);
  const symbols = adapter.extractSymbols(
    "export interface User {\n  id: string;\n}\nexport type Role = 'admin';\nexport function load(): void {}\n",
  );
  const names = symbols.map((s) => s.name);
  assert.ok(names.includes("User"));
  assert.ok(names.includes("Role"));
  assert.ok(names.includes("load"));
});

test("javascript adapter extracts functions and arrow functions", () => {
  const adapter = adapterForLanguage("javascript");
  assert.ok(adapter);
  const symbols = adapter.extractSymbols(
    "function alpha() {}\nconst beta = () => {}\nexport async function gamma() {}\n",
  );
  const names = symbols.map((s) => s.name);
  for (const name of ["alpha", "beta", "gamma"]) {
    assert.ok(names.includes(name), `expected ${name}`);
  }
});

test("python adapter distinguishes classes and functions", () => {
  const adapter = adapterForLanguage("python");
  assert.ok(adapter);
  const symbols = adapter.extractSymbols("class Service:\n    def run(self):\n        pass\n\ndef helper():\n    pass\n");
  const kinds = new Map(symbols.map((s) => [s.name, s.kind]));
  assert.equal(kinds.get("Service"), "class");
  assert.ok(kinds.get("run") === "function" || kinds.get("helper") === "function");
});

test("java adapter parses gradle dependencies", () => {
  const adapter = adapterForLanguage("java");
  assert.ok(adapter);
  const deps = adapter.parseDependencies(
    "build.gradle",
    "implementation 'org.springframework.boot:spring-boot-starter:3.2.0'\ntestImplementation 'junit:junit:4.13.2'",
  );
  assert.ok(deps.some((d) => d.name === "org.springframework.boot:spring-boot-starter"));
  assert.ok(deps.some((d) => d.kind === "development"));
});

test("csharp adapter parses PackageReference entries", () => {
  const adapter = adapterForLanguage("csharp");
  assert.ok(adapter);
  const deps = adapter.parseDependencies(
    "App.csproj",
    '<PackageReference Include="Newtonsoft.Json" Version="13.0.3" />',
  );
  assert.deepEqual(deps[0], { name: "Newtonsoft.Json", version: "13.0.3", kind: "runtime" });
});

test("php adapter parses composer dependencies", () => {
  const adapter = adapterForLanguage("php");
  assert.ok(adapter);
  const deps = adapter.parseDependencies(
    "composer.json",
    '{"require": {"monolog/monolog": "^3.0"}, "require-dev": {"phpunit/phpunit": "^10"}}',
  );
  assert.ok(deps.some((d) => d.name === "monolog/monolog" && d.kind === "runtime"));
  assert.ok(deps.some((d) => d.name === "phpunit/phpunit" && d.kind === "development"));
});

test("sql adapter identifies tables and views", () => {
  const adapter = adapterForLanguage("sql");
  assert.ok(adapter);
  const symbols = adapter.extractSymbols(
    "CREATE TABLE users (id int);\nCREATE OR REPLACE VIEW active AS SELECT 1;\n",
  );
  const kinds = new Map(symbols.map((s) => [s.name, s.kind]));
  assert.equal(kinds.get("users"), "class");
});
