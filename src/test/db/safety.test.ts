import { describe, expect, it } from "vitest";
import { assertSafeTestDatabaseUrl } from "./safety";

const LOCAL = "postgresql://postgres:password@127.0.0.1:54329/pickleruns_test";

describe("assertSafeTestDatabaseUrl", () => {
  it("accepts a loopback URL when no other database is configured", () => {
    expect(() => assertSafeTestDatabaseUrl(LOCAL)).not.toThrow();
    expect(() => assertSafeTestDatabaseUrl(LOCAL, {})).not.toThrow();
  });

  it("accepts localhost", () => {
    expect(() => assertSafeTestDatabaseUrl("postgresql://u:p@localhost:5999/db")).not.toThrow();
  });

  it.each([
    "postgresql://postgres:secret@db.abcdefgh.supabase.co:5432/postgres",
    "postgresql://postgres.abc:secret@aws-0-eu.pooler.supabase.com:6543/postgres",
    "postgresql://u:p@10.0.0.5:5432/db",
    "not a url",
  ])("rejects a non-local database: %s", (url) => {
    expect(() => assertSafeTestDatabaseUrl(url)).toThrow(/127\.0\.0\.1 or localhost/);
  });

  it("rejects a URL identical to DATABASE_URL or DIRECT_URL", () => {
    expect(() => assertSafeTestDatabaseUrl(LOCAL, { DATABASE_URL: LOCAL })).toThrow(/matches DATABASE_URL/);
    expect(() => assertSafeTestDatabaseUrl(LOCAL, { DIRECT_URL: LOCAL })).toThrow(/matches DATABASE_URL/);
  });

  it("rejects a local server that is the one the environment points at", () => {
    const sameServer = "postgresql://postgres:other@127.0.0.1:54329/postgres";

    expect(() => assertSafeTestDatabaseUrl(LOCAL, { DATABASE_URL: sameServer })).toThrow(/matches DATABASE_URL/);
  });

  it("ignores an environment URL for a different server", () => {
    const remote = "postgresql://postgres:secret@db.abcdefgh.supabase.co:5432/postgres";

    expect(() => assertSafeTestDatabaseUrl(LOCAL, { DATABASE_URL: remote, DIRECT_URL: remote })).not.toThrow();
  });
});
