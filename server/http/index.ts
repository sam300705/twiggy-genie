import express, {
  type Express,
  type ErrorRequestHandler,
  type Request,
} from "express";
import { rateLimit } from "express-rate-limit";
import { randomUUID } from "node:crypto";
import {
  authenticate,
  issue,
  failure,
  fail,
  profile,
  address,
  lock,
  Failure,
} from "../auth/index.js";
import { pool, tx } from "../db/index.js";
import { addMeal, call, orders } from "../commerce/index.js";
import { searchContext } from "../commerce/limits.js";
import { mcp } from "../mcp/index.js";
import type { Tools } from "../../shared/contracts/index.js";
const auth = (req: Request) => authenticate(req.get("authorization"));
function filters(req: Request) {
  const q: Record<string, unknown> = { ...req.query };
  for (const k of ["max_price", "max_eta", "min_rating", "price_band"])
    if (typeof q[k] === "string" && q[k].trim()) q[k] = Number(q[k]);
  if (typeof q.allergens === "string") q.allergens = q.allergens.split(",");
  return q;
}
export async function createApp(): Promise<Express> {
  const app = express();
  // On Vercel only, trust the nearest forwarding hop, never an arbitrary chain.
  if (process.env.VERCEL === "1") app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(["/api", "/mcp"], (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.get("origin");
    if (
      origin &&
      origin !== (process.env.APP_ORIGIN || "http://localhost:3000")
    )
      fail("ORIGIN_DENIED", "Untrusted origin", 403);
    next();
  });
  // Leave the Captain's chat endpoint to its smaller streaming-router limit.
  const parse = express.json({ limit: "64kb" });
  app.use(["/api", "/mcp"], (req, res, next) => {
    if (/^\/chat\/?$/i.test(req.path)) return next();
    parse(req, res, next);
  });
  app.post("/mcp", mcp);
  app.all("/mcp", (_req, res) => {
    res.set("Allow", "POST").sendStatus(405);
  });
  const api = express.Router();
  app.use("/api", api);
  api.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  api.get("/ready", async (_req, res) => {
    try {
      const { rows } = await pool.query(
        "select (select count(*) from restaurants)=120 and (select count(*) from dishes)=3000 and exists(select 1 from schema_versions where version=2) ok",
      );
      res.status(rows[0].ok ? 200 : 503).json(rows[0]);
    } catch {
      res.status(503).json({ ok: false });
    }
  });
  const loginLimit = rateLimit({
    windowMs: 60000,
    limit: 20,
    message: { error: { code: "RATE_LIMIT", message: "Try again later" } },
  });
  const evalLimit = rateLimit({
    windowMs: 60000,
    limit: 120,
    message: { error: { code: "RATE_LIMIT", message: "Try again later" } },
  });
  for (const mode of ["signup", "login", "eval"] as const)
    api.post(
      mode === "eval" ? "/eval/token" : "/auth/" + mode,
      mode === "eval" ? evalLimit : loginLimit,
      async (req, res) => {
        res.json(await issue(mode, req.body));
      },
    );
  api.get("/search-context", async (req, res) => {
    const user = await auth(req);
    res.json(await tx(async (db) => searchContext(await lock(db, user))));
  });
  api.post("/auth/logout", async (req, res) => {
    const { owner, key } = await auth(req);
    await pool.query("delete from sessions where digest=$1 and owner=$2", [
      key,
      owner,
    ]);
    res.json({ ok: true });
  });
  for (const method of ["get", "patch", "post"] as const) {
    const paths =
      method === "get"
        ? ["/profile", "/addresses", "/orders"]
        : method === "post"
          ? ["/addresses"]
          : ["/profile"];
    api[method](paths, async (req: Request, res: express.Response) => {
      const user = await auth(req);
      res.json(
        await tx(async (db) => {
          const u = await lock(db, user);
          if (method === "get") {
            if (req.path.startsWith("/orders"))
              return { orders: await orders(db, user.owner) };
            return req.path.startsWith("/profile")
              ? u.profile
              : { addresses: u.addresses };
          }
          if (method === "patch") {
            const next = { ...u.profile, ...profile.partial().parse(req.body) };
            await db.query(
              "update customers set profile=$2,revision=revision+1 where id=$1",
              [user.owner, next],
            );
            return next;
          }
          const a = { ...address.parse(req.body), id: randomUUID() };
          if (a.city !== u.profile.city) fail("CITY_CONFLICT");
          await db.query(
            "update customers set addresses=$2,revision=revision+1 where id=$1",
            [user.owner, JSON.stringify([a, ...u.addresses])],
          );
          return a;
        }),
      );
    });
  }
  const route =
    (name: keyof Tools, input: (r: Request) => unknown = () => ({})) =>
    async (req: Request, res: express.Response) => {
      res.json(await call(await auth(req), name, input(req)));
    };
  api.get("/restaurants", route("search_restaurants", filters));
  api.get(
    "/restaurants/:id/menu",
    route("get_menu", (r) => ({ ...filters(r), restaurant_id: r.params.id })),
  );
  api.get("/cart", route("view_cart"));
  api.post("/cart/meal", async (req, res) => {
    const start = performance.now();
    res.set("X-Request-Id", randomUUID());
    let cart;
    try {
      cart = await addMeal(await auth(req), req.body);
    } finally {
      res.set(
        "Server-Timing",
        "meal;dur=" + (performance.now() - start).toFixed(1),
      );
    }
    res.json(cart);
  });
  api.patch(
    "/cart/items/:dishId",
    route("add_to_cart", (r) => {
      if (
        !r.body ||
        Array.isArray(r.body) ||
        (r.body.dish_id !== undefined && r.body.dish_id !== r.params.dishId)
      )
        fail("INVALID_INPUT", "Supply an edit for the dish in the path");
      return {
        operation: "set",
        ...r.body,
        dish_id: r.params.dishId,
      };
    }),
  );
  api.post(
    "/orders/preview",
    route("preview_order", (r) => r.body ?? {}),
  );
  api.post(
    "/orders",
    route("place_order", (r) => r.body),
  );
  api.get(
    "/orders/:id",
    route("track_order", (r) => ({ order_id: r.params.id })),
  );
  api.post(
    "/orders/:id/cancel",
    route("cancel_order", (r) => ({ ...r.body, order_id: r.params.id })),
  );
  const errors: ErrorRequestHandler = (e, _req, res, next) => {
    if (res.headersSent) return next(e);
    const { status, body } = failure(
      e?.type === "entity.parse.failed" || e?.type === "entity.too.large"
        ? new Failure("INVALID_INPUT", "Invalid JSON body", 400)
        : e,
    );
    if (status === 401) res.set("WWW-Authenticate", "Bearer");
    if (status === 500)
      console.error("Backend request failed", e?.name, e?.code);
    res.status(status).json(body);
  };
  app.use(errors);
  return app;
}
