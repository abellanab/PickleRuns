import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

// `prepare: false`: Supabase pgBouncer runs in transaction mode, which does not support prepared statements.
// `max: 3`: one instance serves many requests at once, and with a single connection a host's tap waited
// behind every viewer's refresh. Kept small, with idle connections released after 20s, so many
// instances do not exhaust the pooler.
function createDb() {
  const client = postgres(env.DATABASE_URL, {
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle(client, { schema });
}

// Reused across dev reloads, which would otherwise open a new pool each time this module changes.
const globalForDb = globalThis as unknown as { db?: ReturnType<typeof createDb> };

export const db = globalForDb.db ?? createDb();

if (process.env.NODE_ENV !== "production") globalForDb.db = db;
