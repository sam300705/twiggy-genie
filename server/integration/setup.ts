import "dotenv/config";
import { pool, migrate, seed } from "../db/index.js";
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL");
try {
  await migrate();
  await seed();
  console.log("Database initialized");
} finally {
  await pool.end();
}
