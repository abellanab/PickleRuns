import { inject } from "vitest";
import postgres from "postgres";
import { assertSafeTestDatabaseUrl } from "./safety";

export type AdminSql = ReturnType<typeof postgres>;

// Kept on globalThis with the client: vitest re-evaluates this module per test file, but the
// connection (and the closure that fills this array) outlives it.
const globalForAdmin = globalThis as unknown as { testAdminSql?: AdminSql; testNotices?: string[] };

export const notices: string[] = (globalForAdmin.testNotices ??= []);

// Superuser connection, separate from the app's `@/db` client. Used for resets, raw
// trigger/constraint checks and RLS role switching.
export function adminSql(): AdminSql {
  if (!globalForAdmin.testAdminSql) {
    const url = inject("testDatabaseUrl");
    assertSafeTestDatabaseUrl(url);
    globalForAdmin.testAdminSql = postgres(url, {
      prepare: false,
      max: 2,
      onnotice: (notice) => {
        notices.push(String(notice.message));
      },
    });
  }
  return globalForAdmin.testAdminSql;
}

export async function resetDatabase(): Promise<void> {
  const sql = adminSql();
  // Only the stub creates this table; a database without it is not a throwaway test database.
  const [marker] = await sql`SELECT to_regclass('public.test_realtime_log') AS marker`;
  if (!marker.marker) {
    throw new Error("Refusing to truncate: this database was not created by the DB test harness.");
  }
  const tables = await sql<{ name: string }[]>`
    SELECT format('%I.%I', schemaname, tablename) AS name
    FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> 'pgmigrations'`;
  const list = [...tables.map((t) => t.name), "auth.users"].join(", ");
  await sql.unsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  notices.length = 0;
}

export type RealtimeCall = {
  topic: string;
  event: string;
  payload: unknown;
  private: boolean;
};

export async function realtimeCalls(): Promise<RealtimeCall[]> {
  return adminSql()<RealtimeCall[]>`
    SELECT topic, event, payload, private FROM public.test_realtime_log ORDER BY id`;
}

export async function clearRealtimeCalls(): Promise<void> {
  await adminSql()`TRUNCATE public.test_realtime_log`;
}

export type SessionRole = { role: "anon" } | { role: "authenticated"; userId: string };

// Runs `fn` the way PostgREST would: inside a transaction, as a non-superuser role with the
// JWT subject claim set. The transaction is always rolled back.
export async function asRole<T>(
  session: SessionRole,
  fn: (tx: postgres.TransactionSql) => Promise<T>,
): Promise<T> {
  const sql = adminSql();
  const rollback = Symbol("rollback");
  let result: T | undefined;
  try {
    await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL ROLE ${session.role}`);
      if (session.role === "authenticated") {
        await tx`SELECT set_config('request.jwt.claim.sub', ${session.userId}, true)`;
      }
      result = await fn(tx);
      throw rollback;
    });
  } catch (err) {
    if (err !== rollback) throw err;
  }
  return result as T;
}

type PgErrorShape = { code?: string; constraint_name?: string; message?: string; cause?: unknown };

export function pgErrorOf(err: unknown): PgErrorShape {
  let current: unknown = err;
  for (let depth = 0; depth < 3 && typeof current === "object" && current !== null; depth++) {
    const candidate = current as PgErrorShape;
    if (typeof candidate.code === "string") return candidate;
    current = candidate.cause;
  }
  return {};
}

export async function pgErrorFrom(promise: PromiseLike<unknown>): Promise<PgErrorShape> {
  try {
    await promise;
  } catch (err) {
    return pgErrorOf(err);
  }
  throw new Error("Expected the statement to fail, but it succeeded");
}
