import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forwardedAuth } from "./forwarded-auth";

const PUBLISHABLE = "sb_publishable_test";
const SECRET = "sb_secret_test";

const visitor = (ip?: string) => new Headers(ip ? { "x-forwarded-for": ip } : {});

describe("forwardedAuth", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE);
    vi.stubEnv("SUPABASE_SECRET_KEY", SECRET);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sends each visitor's own address with the secret key", () => {
    expect(forwardedAuth(visitor("203.0.113.7, 10.0.0.1"))).toEqual({
      key: SECRET,
      global: { headers: { "sb-forwarded-for": "203.0.113.7" } },
    });
  });

  it("uses the publishable key when the secret key is missing or is a legacy key", () => {
    for (const key of ["", "eyJhbGciOi.legacy.service_role"]) {
      vi.stubEnv("SUPABASE_SECRET_KEY", key);
      expect(forwardedAuth(visitor("203.0.113.7"))).toEqual({ key: PUBLISHABLE });
    }
  });

  it("never uses the secret key without an address to forward", () => {
    expect(forwardedAuth(visitor())).toEqual({ key: PUBLISHABLE });
  });
});
