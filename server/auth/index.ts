import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool, tx } from "../db/index.js";
import type { PoolClient } from "pg";
export class Failure extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 422,
    public recovery?: string,
  ) {
    super(message);
  }
}
export function fail(
  code: string,
  message = code.replaceAll("_", " "),
  status = 422,
  recovery?: string,
): never {
  throw new Failure(code, message, status, recovery);
}
export function failure(e: unknown) {
  const f =
    e instanceof Failure
      ? e
      : e instanceof z.ZodError
        ? new Failure(
            "INVALID_INPUT",
            e.issues[0].path.join(".") + " " + e.issues[0].message,
          )
        : new Failure("INTERNAL", "Service unavailable", 500);
  return {
    status: f.status,
    body: {
      error: {
        code: f.code,
        message: f.message,
        ...(f.recovery ? { recovery: f.recovery } : {}),
      },
    },
  };
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const secret = () => randomBytes(32).toString("base64url");
export const city = z.enum([
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
]);
export const diet = z.enum(["veg", "nonveg", "jain"]);
export const allergens = z
  .array(
    z.enum([
      "egg",
      "peanut",
      "tree_nut",
      "soy",
      "dairy",
      "gluten",
      "shellfish",
    ]),
  )
  .max(7);
export const money = z.number().positive().max(10000000).multipleOf(0.01);
export const profile = z.strictObject({
  city,
  diet,
  allergens,
  budget: money.nullish(),
});
export const address = z.strictObject({
  city,
  label: z.string().trim().min(1).max(150),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
const credentials = z.strictObject({
  email: z.email().max(254).toLowerCase(),
  password: z
    .string()
    .min(8)
    .refine((v) => Buffer.byteLength(v) <= 72, "Maximum 72 bytes"),
});
export async function issue(mode: "signup" | "login" | "eval", body: unknown) {
  const data =
    mode === "eval"
      ? { profile: profile.parse(body) }
      : mode === "signup"
        ? credentials.extend({ profile }).parse(body)
        : credentials.parse(body);
  const hash =
    mode === "signup" && "password" in data
      ? await bcrypt.hash(data.password, 12)
      : null;
  return tx(async (db) => {
    let owner: string;
    if ("profile" in data) {
      const row = (
        await db.query(
          "insert into customers(email,password_hash,profile) values($1,$2,$3) on conflict do nothing returning id",
          ["email" in data ? data.email : null, hash, data.profile],
        )
      ).rows[0];
      if (!row) fail("EMAIL_TAKEN", "Email already registered", 409);
      owner = row.id;
    } else {
      const row = (
        await db.query(
          "select id,password_hash from customers where email=$1",
          [data.email],
        )
      ).rows[0];
      if (!row || !(await bcrypt.compare(data.password, row.password_hash)))
        fail("INVALID_LOGIN", "Invalid credentials", 401);
      owner = row.id;
    }
    const token = secret();
    await db.query("insert into sessions(digest,owner) values($1,$2)", [
      digest(token),
      owner,
    ]);
    return { token };
  });
}
export async function authenticate(header?: string) {
  const match = /^Bearer ([\w-]{43})$/i.exec(header || "");
  if (!match) fail("UNAUTHORIZED", "Bearer required", 401);
  const key = digest(match[1]);
  const row = (
    await pool.query(
      "select owner from sessions where digest=$1 and expires>clock_timestamp()",
      [key],
    )
  ).rows[0];
  if (!row) fail("UNAUTHORIZED", "Invalid or expired session", 401);
  return { owner: String(row.owner), key };
}
export type Identity = Awaited<ReturnType<typeof authenticate>>;
export async function lock(db: PoolClient, user: Identity) {
  const row = (
    await db.query("select * from customers where id=$1 for update", [
      user.owner,
    ])
  ).rows[0];
  const session = (
    await db.query(
      "select search_limits from sessions where owner=$1 and digest=$2 and expires>clock_timestamp() for share",
      [user.owner, user.key],
    )
  ).rows[0];
  if (!session) fail("UNAUTHORIZED", "Expired session", 401);
  return { ...row, limits: session.search_limits } as {
    limits: import("../commerce/limits.js").Limits;
    profile: z.infer<typeof profile>;
    addresses: (z.infer<typeof address> & { id: string })[];
    revision: number;
    cap: string | null;
  };
}
