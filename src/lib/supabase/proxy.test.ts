import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { updateSession } from "./proxy";

const { getClaims } = vi.hoisted(() => ({ getClaims: vi.fn() }));

vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid" } }));
vi.mock("./forwarded-auth", () => ({ forwardedAuth: () => ({ key: "test" }) }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: { setAll: (cookies: unknown[]) => void } }) => ({
    auth: {
      getClaims: async () => {
        const claims = getClaims();
        options.cookies.setAll([
          { name: "session", value: claims ? "refreshed" : "", options: { path: "/", maxAge: claims ? 600 : 0 } },
          { name: "session.1", value: "", options: { path: "/", maxAge: 0 } },
        ]);
        return { data: { claims } };
      },
    },
  }),
}));

describe("session cookies on navigation", () => {
  it("keeps a refreshed session when redirecting a signed-in user away from login", async () => {
    getClaims.mockReturnValueOnce({ sub: "host" });
    const res = await updateSession(new NextRequest("https://example.invalid/login"));
    expect(res.headers.get("location")).toBe("https://example.invalid/dashboard");
    expect(res.cookies.get("session")).toMatchObject({ value: "refreshed", maxAge: 600 });
    expect(res.cookies.get("session.1")).toMatchObject({ maxAge: 0 });
  });

  it("clears expired cookies when redirecting to sign in", async () => {
    getClaims.mockReturnValueOnce(null);
    const res = await updateSession(new NextRequest("https://example.invalid/account"));
    expect(res.headers.get("location")).toBe("https://example.invalid/login?next=%2Faccount");
    expect(res.cookies.get("session")).toMatchObject({ value: "", maxAge: 0 });
  });
});
