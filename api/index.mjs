import { initialize } from "../dist/app.mjs";
let ready;
export default async function handler(req, res) {
  try {
    const app = await (ready ??= initialize());
    return app(req, res);
  } catch {
    ready = undefined;
    res.writeHead(503, {
      "content-type": "application/json",
      "cache-control": "no-store",
    });
    res.end(
      JSON.stringify({
        error: {
          code: "SETUP_REQUIRED",
          message: "Check PostgreSQL connection and application origin.",
        },
      }),
    );
  }
}
