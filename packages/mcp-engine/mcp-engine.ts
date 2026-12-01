export type MCPToolDescriptor = {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
};

export type MCPCallResult = {
  content: unknown[];
  structuredContent?: unknown;
  isError: boolean;
};

type JsonRpcResponse = {
  jsonrpc?: unknown;
  id?: unknown;
  result?: unknown;
  error?: { code?: unknown; message?: unknown; data?: unknown };
};

type MCPTransport = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const PROTOCOL_VERSION = "2025-03-26";
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 15_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseResponse(text: string, contentType: string): unknown {
  if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) {
    throw new Error("MCP server response exceeded the size limit");
  }
  if (contentType.includes("text/event-stream")) {
    const data = text
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    for (let index = data.length - 1; index >= 0; index--) {
      try {
        return JSON.parse(data[index]);
      } catch {
        continue;
      }
    }
    throw new Error("MCP event stream did not contain a JSON-RPC response");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("MCP server returned invalid JSON");
  }
}

async function postJsonRpc(
  endpoint: string,
  request: Record<string, unknown>,
  fetcher: MCPTransport,
  sessionId?: string,
): Promise<{ response: JsonRpcResponse; sessionId?: string }> {
  let response: Response;
  try {
    response = await fetcher(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": PROTOCOL_VERSION,
        ...(sessionId ? { "mcp-session-id": sessionId } : {}),
      },
      redirect: "error",
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Could not reach the configured MCP server");
  }
  if (!response.ok) {
    throw new Error(`MCP server returned HTTP ${response.status}`);
  }
  const nextSessionId = response.headers.get("mcp-session-id") ?? sessionId;
  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();
  const parsed = parseResponse(text, contentType);
  if (!isRecord(parsed) || parsed.jsonrpc !== "2.0") {
    throw new Error("MCP server returned an invalid JSON-RPC response");
  }
  if (isRecord(parsed.error)) {
    const message = typeof parsed.error.message === "string"
      ? parsed.error.message.slice(0, 500)
      : "MCP method failed";
    throw new Error(message);
  }
  return { response: parsed as JsonRpcResponse, sessionId: nextSessionId };
}

async function initializeMCP(
  endpoint: string,
  fetcher: MCPTransport,
): Promise<string | undefined> {
  const initialized = await postJsonRpc(
    endpoint,
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: "Codevia AI", version: "1.0.0" },
      },
    },
    fetcher,
  );
  if (!isRecord(initialized.response.result)) {
    throw new Error("MCP server initialization returned no capabilities");
  }
  const negotiated = initialized.response.result.protocolVersion;
  if (typeof negotiated !== "string") {
    throw new Error("MCP server did not negotiate a protocol version");
  }
  let notificationResponse: Response;
  try {
    notificationResponse = await fetcher(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
        "mcp-protocol-version": negotiated,
        ...(initialized.sessionId
          ? { "mcp-session-id": initialized.sessionId }
          : {}),
      },
      redirect: "error",
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "notifications/initialized",
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Could not complete the MCP initialization handshake");
  }
  if (!notificationResponse.ok && notificationResponse.status !== 202) {
    throw new Error(`MCP initialization notification returned HTTP ${notificationResponse.status}`);
  }
  return initialized.sessionId;
}

/** Validate an administrator-supplied streamable HTTP MCP endpoint. */
export function validateMcpEndpoint(value: unknown): string {
  if (typeof value !== "string" || value.length > 2048) {
    throw new Error("MCP endpoint must be a URL of 2,048 characters or fewer");
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("MCP endpoint must be a valid HTTPS URL");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.hostname === "localhost" ||
    url.hostname.endsWith(".localhost") ||
    url.hostname.endsWith(".local") ||
    url.hostname.endsWith(".internal") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) ||
    url.hostname.includes(":")
  ) {
    throw new Error("MCP endpoints must use a public HTTPS hostname without credentials, query, or fragment");
  }
  return url.toString();
}

/** Perform the MCP initialize handshake and discover remote tools. */
export async function discoverMCPTools(
  endpoint: string,
  fetcher: MCPTransport = fetch,
): Promise<MCPToolDescriptor[]> {
  const sessionId = await initializeMCP(endpoint, fetcher);
  const listed = await postJsonRpc(
    endpoint,
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    fetcher,
    sessionId,
  );
  if (!isRecord(listed.response.result) || !Array.isArray(listed.response.result.tools)) {
    throw new Error("MCP server returned an invalid tools/list result");
  }
  return listed.response.result.tools.map((tool: unknown) => {
    if (
      !isRecord(tool) ||
      typeof tool.name !== "string" ||
      !tool.name.trim() ||
      tool.name.length > 128 ||
      (tool.description !== undefined && typeof tool.description !== "string") ||
      (tool.inputSchema !== undefined && !isRecord(tool.inputSchema))
    ) {
      throw new Error("MCP server returned an invalid tool descriptor");
    }
    return {
      name: tool.name,
      ...(typeof tool.description === "string"
        ? { description: tool.description.slice(0, 2000) }
        : {}),
      ...(isRecord(tool.inputSchema)
        ? { inputSchema: tool.inputSchema }
        : {}),
    };
  });
}

/** Execute one remote MCP tool using the standard tools/call JSON-RPC method. */
export async function callMCPTool(
  endpoint: string,
  name: string,
  args: Record<string, unknown>,
  fetcher: MCPTransport = fetch,
): Promise<MCPCallResult> {
  const sessionId = await initializeMCP(endpoint, fetcher);
  const called = await postJsonRpc(
    endpoint,
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name, arguments: args },
    },
    fetcher,
    sessionId,
  );
  if (!isRecord(called.response.result) || !Array.isArray(called.response.result.content)) {
    throw new Error("MCP server returned an invalid tools/call result");
  }
  if (called.response.result.content.length > 100) {
    throw new Error("MCP tool returned too many content blocks");
  }
  return {
    content: called.response.result.content,
    ...(called.response.result.structuredContent !== undefined
      ? { structuredContent: called.response.result.structuredContent }
      : {}),
    isError: called.response.result.isError === true,
  };
}
