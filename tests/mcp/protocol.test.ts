import assert from "node:assert/strict";
import test from "node:test";
import {
  callMCPTool,
  discoverMCPTools,
  validateMcpEndpoint,
} from "../../packages/mcp-engine/index.js";

function mockServer(toolResult?: unknown) {
  const methods: string[] = [];
  const fetcher = async (_input: RequestInfo | URL, init?: RequestInit) => {
    const request = JSON.parse(String(init?.body)) as {
      id?: number;
      method?: string;
    };
    if (request.method) methods.push(request.method);
    if (request.method === "notifications/initialized") {
      return new Response(null, { status: 202 });
    }
    const result = request.method === "initialize"
      ? {
          protocolVersion: "2025-03-26",
          capabilities: { tools: {} },
          serverInfo: { name: "test-server", version: "1.0" },
        }
      : request.method === "tools/list"
        ? { tools: [{ name: "lookup", description: "Read a record", inputSchema: { type: "object" } }] }
        : toolResult;
    return new Response(
      JSON.stringify({ jsonrpc: "2.0", id: request.id, result }),
      { headers: { "content-type": "application/json" } },
    );
  };
  return { fetcher, methods };
}

test("MCP discovery performs initialize and tools/list protocol calls", async () => {
  const mock = mockServer();
  const tools = await discoverMCPTools("https://mcp.example.com/api", mock.fetcher);
  assert.deepEqual(mock.methods, ["initialize", "notifications/initialized", "tools/list"]);
  assert.equal(tools[0].name, "lookup");
  assert.deepEqual(tools[0].inputSchema, { type: "object" });
});

test("MCP dispatch performs tools/call and returns structured content", async () => {
  const mock = mockServer({
    content: [{ type: "text", text: "ok" }],
    structuredContent: { result: "ok" },
  });
  const result = await callMCPTool(
    "https://mcp.example.com/api",
    "lookup",
    { key: "value" },
    mock.fetcher,
  );
  assert.equal(mock.methods.at(-1), "tools/call");
  assert.deepEqual(result.structuredContent, { result: "ok" });
  assert.equal(result.isError, false);
});

test("MCP endpoints reject insecure or credential-bearing URLs", () => {
  assert.throws(() => validateMcpEndpoint("http://mcp.example.com"), /HTTPS/);
  assert.throws(() => validateMcpEndpoint("https://user:pass@mcp.example.com"), /public HTTPS/);
  assert.equal(
    validateMcpEndpoint("https://mcp.example.com/tools"),
    "https://mcp.example.com/tools",
  );
});
