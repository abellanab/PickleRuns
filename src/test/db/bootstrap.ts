import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { runner } from "node-pg-migrate";
import postgres from "postgres";
import { assertSafeTestDatabaseUrl, type ForeignDatabaseEnv } from "./safety";

const repoRoot = resolve(__dirname, "..", "..", "..");
const baselineDir = join(repoRoot, "db", "baseline");
const migrationsDir = join(repoRoot, "db", "migrations");
const DATABASE_NAME = "pickleruns_test";

export type TestDatabase = {
  url: string;
  stop: () => Promise<void>;
};

async function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") {
        server.close();
        reject(new Error("Could not allocate a free port"));
        return;
      }
      server.close(() => resolvePort(address.port));
    });
  });
}

// Mirrors tools/apply-baseline.mjs (which reads .env, so it cannot be pointed at a throwaway DB).
async function applyBaseline(url: string): Promise<void> {
  const schemaSql = readFileSync(join(baselineDir, "schema.sql"), "utf8");
  const applied: string[] = JSON.parse(readFileSync(join(baselineDir, "applied-migrations.json"), "utf8"));
  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => undefined });
  try {
    await sql.begin(async (tx) => {
      await tx.unsafe(readFileSync(join(__dirname, "supabase-stub.sql"), "utf8"));
      await tx.unsafe(schemaSql);
      await tx.unsafe(`
        CREATE TABLE public.pgmigrations (
          id serial PRIMARY KEY,
          name varchar(255) NOT NULL,
          run_on timestamp NOT NULL
        )`);
      for (const name of applied) {
        await tx`INSERT INTO public.pgmigrations (name, run_on) VALUES (${name}, now())`;
      }
    });
  } finally {
    await sql.end();
  }
}

// Same options as tools/run-pg-migrate.mjs, but programmatic so node-pg-migrate's CLI never loads .env.
async function applyPendingMigrations(url: string): Promise<void> {
  await runner({
    databaseUrl: url,
    dir: migrationsDir,
    direction: "up",
    migrationsTable: "pgmigrations",
    schema: "public",
    createSchema: true,
    checkOrder: false,
    decamelize: true,
    log: () => undefined,
  });
}

export function listMigrationNames(): string[] {
  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".js"))
    .map((file) => file.replace(/\.js$/, ""))
    .sort();
}

export async function startTestDatabase(foreign: ForeignDatabaseEnv): Promise<TestDatabase> {
  const port = await freePort();
  const url = `postgresql://postgres:password@127.0.0.1:${port}/${DATABASE_NAME}`;
  assertSafeTestDatabaseUrl(url, foreign);

  const server = new EmbeddedPostgres({
    databaseDir: mkdtempSync(join(tmpdir(), "pickleruns-pgtest-")),
    port,
    user: "postgres",
    password: "password",
    persistent: false,
    // Durability is irrelevant for a database that is deleted at the end of the run.
    postgresFlags: ["-c", "fsync=off", "-c", "synchronous_commit=off", "-c", "full_page_writes=off"],
    onLog: () => undefined,
    onError: (message) => console.error("[embedded-postgres]", message),
  });

  await server.initialise();
  await server.start();
  try {
    await server.createDatabase(DATABASE_NAME);
    await applyBaseline(url);
    await applyPendingMigrations(url);
  } catch (err) {
    await server.stop();
    throw err;
  }

  return { url, stop: () => server.stop() };
}
