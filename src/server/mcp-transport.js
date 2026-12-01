import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import { validateMcpEndpoint } from "../../packages/mcp-engine/index.js";
const MAX_MCP_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_MCP_REQUEST_BYTES = 2 * 1024 * 1024;
const MAX_MCP_HEADER_BYTES = 16 * 1024;
export function isPublicMcpAddress(address) {
    const normalized = address.toLowerCase().split("%")[0];
    const family = isIP(normalized);
    if (family === 4) {
        const parts = normalized.split(".").map(Number);
        if (parts.length !== 4)
            return false;
        const [a, b, c] = parts;
        return !(a === 0 ||
            a === 10 ||
            a === 127 ||
            (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && (b === 0 || b === 168)) ||
            (a === 192 && b === 88 && c === 99) ||
            (a === 198 && (b === 18 || b === 19)) ||
            (a === 198 && b === 51 && c === 100) ||
            (a === 203 && b === 0 && c === 113) ||
            a >= 224);
    }
    if (family !== 6)
        return false;
    const groups = normalized.split(":");
    const first = Number.parseInt(groups[0] || "0", 16);
    const second = Number.parseInt(groups[1] || "0", 16);
    if (first < 0x2000 || first > 0x3fff)
        return false;
    if (first === 0x2001 &&
        (second === 0 ||
            second === 2 ||
            (second >= 0x10 && second <= 0x2f) ||
            second === 0x0db8)) {
        return false;
    }
    return first !== 0x2002;
}
async function resolvePublicAddresses(hostname) {
    let addresses;
    try {
        addresses = await lookup(hostname, { all: true, order: "ipv4first" });
    }
    catch {
        throw new Error("MCP endpoint hostname could not be resolved");
    }
    if (!addresses.length ||
        addresses.some(({ address }) => !isPublicMcpAddress(address))) {
        throw new Error("MCP endpoint hostname must resolve only to public IP addresses");
    }
    return addresses;
}
export async function assertPublicMcpEndpoint(value) {
    const endpoint = validateMcpEndpoint(value);
    const hostname = new URL(endpoint).hostname;
    if (isIP(hostname)) {
        throw new Error("MCP endpoint must use a public DNS hostname");
    }
    await resolvePublicAddresses(hostname);
    return endpoint;
}
function requestUrl(input) {
    if (typeof input === "string")
        return new URL(input);
    if (input instanceof URL)
        return input;
    return new URL(input.url);
}
function responseHeaders(response) {
    const headers = new Headers();
    for (const [name, value] of Object.entries(response.headers)) {
        if (value === undefined)
            continue;
        if (Array.isArray(value)) {
            for (const item of value)
                headers.append(name, item);
        }
        else {
            headers.set(name, value);
        }
    }
    return headers;
}
/** Resolve and pin every MCP request to a validated public IP address. */
export function createPinnedMCPTransport(endpoint) {
    const normalizedEndpoint = validateMcpEndpoint(endpoint);
    const endpointUrl = new URL(normalizedEndpoint);
    return async (input, init = {}) => {
        const target = requestUrl(input);
        if (target.href !== normalizedEndpoint) {
            throw new Error("MCP transport refused a request to a different endpoint");
        }
        const addresses = await resolvePublicAddresses(endpointUrl.hostname);
        const address = addresses[0];
        if (!address)
            throw new Error("MCP endpoint hostname has no public address");
        if (init.body !== undefined &&
            init.body !== null &&
            typeof init.body !== "string" &&
            !(init.body instanceof Uint8Array)) {
            throw new Error("MCP transport only accepts bounded text or byte request bodies");
        }
        const requestBodyBytes = typeof init.body === "string"
            ? Buffer.byteLength(init.body)
            : init.body instanceof Uint8Array
                ? init.body.byteLength
                : 0;
        if (requestBodyBytes > MAX_MCP_REQUEST_BYTES) {
            throw new Error("MCP request exceeded the size limit");
        }
        const headers = new Headers(init.headers);
        headers.set("accept-encoding", "identity");
        headers.set("host", endpointUrl.host);
        const requestHeaders = {};
        headers.forEach((value, name) => {
            requestHeaders[name] = value;
        });
        const options = {
            protocol: "https:",
            hostname: address.address,
            family: address.family,
            port: endpointUrl.port ? Number(endpointUrl.port) : 443,
            path: `${endpointUrl.pathname}${endpointUrl.search}`,
            method: init.method ?? "GET",
            headers: requestHeaders,
            servername: endpointUrl.hostname,
            maxHeaderSize: MAX_MCP_HEADER_BYTES,
            ...(init.signal ? { signal: init.signal } : {}),
        };
        return new Promise((resolve, reject) => {
            const request = httpsRequest(options, (response) => {
                const declaredLength = Number(response.headers["content-length"]);
                if (Number.isFinite(declaredLength) &&
                    declaredLength > MAX_MCP_RESPONSE_BYTES) {
                    response.destroy();
                    request.destroy();
                    reject(new Error("MCP server response exceeded the size limit"));
                    return;
                }
                const chunks = [];
                let responseBytes = 0;
                response.on("data", (chunk) => {
                    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                    responseBytes += bytes.byteLength;
                    if (responseBytes > MAX_MCP_RESPONSE_BYTES) {
                        response.destroy();
                        request.destroy();
                        reject(new Error("MCP server response exceeded the size limit"));
                        return;
                    }
                    chunks.push(bytes);
                });
                response.on("aborted", () => {
                    reject(new Error("MCP server closed the response unexpectedly"));
                });
                response.on("error", reject);
                response.on("end", () => {
                    const status = response.statusCode ?? 502;
                    const body = [204, 205, 304].includes(status)
                        ? null
                        : Buffer.concat(chunks);
                    resolve(new Response(body, {
                        status,
                        headers: responseHeaders(response),
                    }));
                });
            });
            request.on("error", reject);
            if (init.body !== undefined && init.body !== null) {
                request.write(init.body);
            }
            request.end();
        });
    };
}
