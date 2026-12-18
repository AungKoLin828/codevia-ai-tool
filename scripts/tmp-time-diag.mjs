// One-off: does reasoning output (content:null + reasoning text) explain the
// empty content? Print the full message object for one reasoning model.
const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    "X-Title": "Codevia AI diag",
  },
  body: JSON.stringify({
    model: "liquid/lfm-3-1.7b:free",
    messages: [{ role: "user", content: "Say OK." }],
    max_tokens: 40,
  }),
  signal: AbortSignal.timeout(15_000),
});
console.log(r.status);
const parsed = await r.json();
console.log(JSON.stringify(parsed.choices?.[0]?.message, null, 1));
console.log("usage:", JSON.stringify(parsed.usage));
process.exit(0);
