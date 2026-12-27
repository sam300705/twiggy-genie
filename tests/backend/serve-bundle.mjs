// Run the real Vercel entry point in a fresh process, without a public listener.
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
const { default: handler } = await import(pathToFileURL(process.argv[2]).href);
const server = createServer(handler);
server.listen(0, "127.0.0.1", () => {
  const origin = "http://127.0.0.1:" + server.address().port;
  process.env.APP_ORIGIN = origin;
  process.send(origin);
});
process.on("disconnect", () => process.exit());
