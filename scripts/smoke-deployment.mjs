import "dotenv/config";

const configuredUrl = process.env.SMOKE_BASE_URL;
if (!configuredUrl) {
  throw new Error("Set SMOKE_BASE_URL to the deployed Codevia AI base URL");
}
const baseUrl = new URL(configuredUrl);
if (
  baseUrl.username ||
  baseUrl.password ||
  baseUrl.search ||
  baseUrl.hash ||
  (baseUrl.protocol !== "https:" &&
    !(baseUrl.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(baseUrl.hostname)))
) {
  throw new Error("SMOKE_BASE_URL must be a public HTTPS URL (HTTP is allowed only on localhost)");
}
baseUrl.pathname = baseUrl.pathname.replace(/\/+$/, "");

async function request(path) {
  const response = await fetch(new URL(path, baseUrl), {
    headers: { accept: "application/json, text/html" },
    signal: AbortSignal.timeout(15_000),
    redirect: "error",
  });
  return response;
}

const healthResponse = await request("/api/health");
if (!healthResponse.ok) {
  throw new Error(`/api/health returned HTTP ${healthResponse.status}`);
}
const health = await healthResponse.json();
if (health.success !== true || health.database !== "ok") {
  throw new Error(`/api/health is unhealthy: ${JSON.stringify(health)}`);
}

const authResponse = await request("/api/auth/me");
if (authResponse.status !== 401) {
  throw new Error(`/api/auth/me should return 401 without a session, got ${authResponse.status}`);
}

const oauthResponse = await fetch(new URL("/api/auth/github", baseUrl), {
  headers: { accept: "application/json" },
  signal: AbortSignal.timeout(15_000),
  redirect: "manual",
});
const authorizationUrl = oauthResponse.headers.get("location");
if (oauthResponse.status !== 302 || !authorizationUrl) {
  throw new Error(`/api/auth/github did not start OAuth (HTTP ${oauthResponse.status})`);
}
const authorizationTarget = new URL(authorizationUrl);
if (
  authorizationTarget.origin !== "https://github.com" ||
  authorizationTarget.pathname !== "/login/oauth/authorize"
) {
  throw new Error("/api/auth/github returned an unexpected OAuth destination");
}

const pageResponse = await request("/languages");
if (
  !pageResponse.ok ||
  !(pageResponse.headers.get("content-type") ?? "").includes("text/html")
) {
  throw new Error(`/languages did not serve the web application (HTTP ${pageResponse.status})`);
}

if (baseUrl.protocol === "https:") {
  const requiredHeaders = [
    "content-security-policy",
    "permissions-policy",
    "referrer-policy",
    "strict-transport-security",
    "x-content-type-options",
    "x-frame-options",
  ];
  const missingHeaders = requiredHeaders.filter(
    (name) => !pageResponse.headers.get(name),
  );
  if (missingHeaders.length) {
    throw new Error(
      `/languages is missing security headers: ${missingHeaders.join(", ")}`,
    );
  }
}

console.log("Deployment smoke checks passed: health, auth/me (401), GitHub OAuth, and web headers.");
