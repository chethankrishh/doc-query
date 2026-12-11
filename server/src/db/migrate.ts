import dotenv from "dotenv";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

dotenv.config({ path: resolve(__dirname, "../../../.env") });

const migrationsDirectory = resolve(__dirname, "../../migrations");

async function migrate(): Promise<void> {
  const { pool } = await import("./pool.js");
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [726309412]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const names = (await readdir(migrationsDirectory)).filter((name) => name.endsWith(".sql")).sort();
    for (const name of names) {
      const alreadyApplied = await client.query("SELECT 1 FROM schema_migrations WHERE name = $1", [name]);
      if (alreadyApplied.rowCount) continue;

      const sql = await readFile(join(migrationsDirectory, name), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
        await client.query("COMMIT");
        console.info(`Applied migration ${name}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [726309412]).catch(() => undefined);
    client.release();
    await pool.end();
  }
}

migrate().catch((error: unknown) => {
  console.error("Database migration failed", error);
  process.exitCode = 1;
});
