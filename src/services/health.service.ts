import { sql } from "drizzle-orm";
import { db } from "@/db";

const DB_TIMEOUT_MS = 2000;

export async function checkDatabase(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Database check timed out")), DB_TIMEOUT_MS);
  });

  try {
    await Promise.race([db.execute(sql`select 1`), timeout]);
    return true;
  } catch (err) {
    console.error("Health check: database unreachable", err instanceof Error ? err.message : err);
    return false;
  } finally {
    clearTimeout(timer);
  }
}
