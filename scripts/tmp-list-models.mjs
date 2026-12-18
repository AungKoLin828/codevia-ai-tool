// One-off: verify listSelectableFreeModels returns the live free catalog.
const { listSelectableFreeModels } = await import("../src/server/ai.js");
const models = await listSelectableFreeModels();
console.log("total selectable free models:", models.length);
for (const m of models) {
  console.log(
    m.primary ? "*" : " ",
    m.id.padEnd(46),
    (m.contextLength ?? "-").toString().padStart(9),
    m.supportsPlainChat ? "chat" : "no-chat",
    "|",
    m.name,
  );
}
process.exit(0);
