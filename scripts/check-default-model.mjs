// Temporary sanity check for defaultOpenRouterModel logic against the live catalog.
const response = await fetch("https://openrouter.ai/api/v1/models", {
  headers: { Accept: "application/json" },
  signal: AbortSignal.timeout(10000),
});
const data = await response.json();
const raw = Array.isArray(data) ? data : data.data;
const hints = [
  "coder",
  "code",
  "deepseek",
  "qwen",
  "llama",
  "gemma",
  "mistral",
];
const free = raw
  .filter(
    (m) =>
      m.id?.toLowerCase().endsWith(":free") &&
      Number(m.pricing?.prompt) === 0 &&
      Number(m.pricing?.completion) === 0,
  )
  .map((m) => m.id.toLowerCase());
free.sort((a, b) => {
  const rank = (id) => {
    const h = hints.findIndex((v) => id.includes(v));
    return h === -1 ? hints.length : h;
  };
  return rank(a) - rank(b) || a.localeCompare(b);
});
console.log("free models:", free.length);
console.log("chosen default:", free[0]);
console.log("top 5:", free.slice(0, 5).join(", "));
