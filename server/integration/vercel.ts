import { createApp } from "../http/index.js";
import { migrate, seed, pool } from "../db/index.js";
import { chatRouter } from "../agent/chat.js";
export async function initialize() {
  const host =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_URL;
  if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
  if (!process.env.APP_ORIGIN && host)
    process.env.APP_ORIGIN = "https://" + host;
  if (!process.env.APP_ORIGIN) throw Error("Set APP_ORIGIN");
  process.env.MCP_URL ??= process.env.APP_ORIGIN + "/mcp";
  await migrate();
  const { rows } = await pool.query(
    "select (select count(*) from restaurants)=120 and (select count(*) from dishes)=3000 as ok",
  );
  if (!rows[0].ok) await seed();
  const app = await createApp();
  app.use(await chatRouter());
  return app;
}
