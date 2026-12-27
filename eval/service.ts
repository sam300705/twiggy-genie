// Simulate only in the disposable child process. No external model traffic.
import assert from "node:assert/strict";
assert(process.send && process.env.LAB_SCHEMA?.startsWith("lab_"));
let mode = "";
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname === "generativelanguage.googleapis.com")
    return new Response("", { status: 429 });
  if (
    mode === "timeout" &&
    url.pathname === "/mcp" &&
    String(init?.body).includes("tools/call")
  ) {
    await new Promise((resolve) => setTimeout(resolve, 7600));
  }
  return real(input, init);
};
process.on("message", (value) => {
  mode = String(value);
  process.env.GEMINI_MODEL = mode === "quota" ? "gemini-simulation" : "";
  process.env.GEMINI_API_KEY = mode === "quota" ? "simulated-no-network" : "";
  process.send!("ok");
});
await import("../server/integration/index.js");
