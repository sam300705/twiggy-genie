import pg, { type PoolClient } from "pg";
import { readFile } from "node:fs/promises";
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  allowExitOnIdle: true,
});
pool.on("error", () => console.error("Lost idle database connection"));
export async function tx<T>(run: (db: PoolClient) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query("begin");
    const result = await run(db);
    await db.query("commit");
    return result;
  } catch (e) {
    await db.query("rollback");
    throw e;
  } finally {
    db.release();
  }
}
export async function migrate() {
  await tx(async (db) => {
    await db.query("select pg_advisory_xact_lock(45193)");
    await db.query(
      "create table if not exists schema_versions(version int primary key)",
    );
    if (
      !(await db.query("select 1 from schema_versions where version=1"))
        .rowCount
    ) {
      await db.query(`
create table customers(id uuid primary key default gen_random_uuid(),email text unique,password_hash text,profile jsonb not null,addresses jsonb not null default '[]',revision int not null default 0,cap bigint check(cap>0));
create table sessions(digest text primary key,owner uuid references customers not null,expires timestamptz not null default now()+interval '7 days');
create table restaurants(id text primary key,data jsonb not null);
create index by_city on restaurants((data->>'city'));
create table dishes(id text primary key,restaurant text references restaurants not null,paise int not null check(paise>0),data jsonb not null);
create index by_store on dishes(restaurant);
create table cart(owner uuid references customers,dish text references dishes,qty int not null check(qty between 1 and 99),primary key(owner,dish));
create table previews(digest text primary key,owner uuid references customers not null,snapshot jsonb not null,expires timestamptz not null default clock_timestamp()+interval '5 minutes',used boolean not null default false);
create table orders(id uuid primary key default gen_random_uuid(),owner uuid references customers not null,preview text unique references previews not null,snapshot jsonb not null,placed timestamptz not null default clock_timestamp(),cancelled timestamptz);
create index history on orders(owner,placed desc);
create table receipts(owner uuid references customers,key text,payload text not null,result jsonb not null,primary key(owner,key));
insert into schema_versions values(1)`);
    }
    if (
      !(await db.query("select 1 from schema_versions where version=2"))
        .rowCount
    ) {
      await db.query(`alter table sessions add column search_limits jsonb not null default '{}';
        insert into schema_versions values(2)`);
    }
  });
}
export async function seed() {
  const load = async (name: string) =>
    JSON.parse(
      await readFile(
        (process.env.DATA_DIR || "handoff/twiggy_genie_v1") +
          "/" +
          name +
          ".json",
        "utf8",
      ),
    ) as { id: string; restaurant_id?: string }[];
  const r = await load("restaurants"),
    d = await load("dishes");
  if (
    r.length !== 120 ||
    d.length !== 3000 ||
    new Set(r.map((x) => x.id)).size !== 120 ||
    new Set(d.map((x) => x.id)).size !== 3000 ||
    r.some((x) => d.filter((y) => y.restaurant_id === x.id).length !== 25)
  )
    throw Error("Invalid catalog");
  await tx(async (db) => {
    await db.query("select pg_advisory_xact_lock(45193)");
    await db.query(
      "insert into restaurants select x->>'id',x-'description' from jsonb_array_elements($1) x order by 1 on conflict(id) do update set data=excluded.data",
      [JSON.stringify(r)],
    );
    await db.query(
      "insert into dishes select x->>'id',x->>'restaurant_id',(x->>'price')::int*100,x-'price' from jsonb_array_elements($1) x order by 1 on conflict(id) do update set data=excluded.data,restaurant=excluded.restaurant,paise=excluded.paise",
      [JSON.stringify(d)],
    );
  });
}
