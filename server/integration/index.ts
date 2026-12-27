import "dotenv/config";
import express from "express";
import { createApp } from "../http/index.js";
import { chatRouter } from "../agent/chat.js";
const port = Number(process.env.PORT || 3000);
process.env.APP_ORIGIN ??= "http://localhost:" + port;
process.env.MCP_URL ??= process.env.APP_ORIGIN + "/mcp";
if (!process.env.DATABASE_URL)
  throw Error("DATABASE_URL required. Run npm run db before startup.");
const app = await createApp();
app.use(await chatRouter());
app.use(express.static("web/dist"));
app.listen(port, () => console.log("Twiggy listening on", port));
