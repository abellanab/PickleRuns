import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { adminSql } from "./admin";
import { listMigrationNames } from "./bootstrap";

describe("test database", () => {
  it("has every migration in db/migrations recorded as applied", async () => {
    const rows = await adminSql()<{ name: string }[]>`SELECT name FROM public.pgmigrations`;
    const applied = new Set(rows.map((r) => r.name));

    const missing = listMigrationNames().filter((name) => !applied.has(name));

    expect(missing).toEqual([]);
  });

  it("includes migrations newer than the committed baseline", async () => {
    const baseline: string[] = JSON.parse(
      readFileSync(join(__dirname, "..", "..", "..", "db", "baseline", "applied-migrations.json"), "utf8"),
    );
    const pending = listMigrationNames().filter((name) => !baseline.includes(name));
    const [{ n }] = await adminSql()<{ n: number }[]>`
      SELECT count(*)::int AS n FROM public.pgmigrations WHERE name = ANY(${pending})`;

    expect(n).toBe(pending.length);
  });

  it("carries the objects the newest migrations create", async () => {
    const sql = adminSql();
    const [broadcast] = await sql`SELECT to_regprocedure('public.broadcast_run_change()') AS fn`;
    const [nullable] = await sql`
      SELECT is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'score_events' AND column_name = 'queue_entry_id'`;

    expect(broadcast.fn).not.toBeNull();
    expect(nullable.is_nullable).toBe("YES");
  });
});
