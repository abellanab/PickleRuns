import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { GET } from "./route";
import { POST } from "./queue/route";
import { rateLimit } from "@/lib/rate-limit";
import { getRunByCode } from "@/services/run.service";

vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn() }));
vi.mock("@/services/run.service", async (original) => ({
  ...(await original<typeof import("@/services/run.service")>()),
  getRunByCode: vi.fn(),
}));

const code = "ABC-234";
const id = "f4277364-9634-47da-89da-315b3f748901";

function read(runId?: string) {
  const url = new URL(`https://example.test/api/runs/${code}`);
  if (runId) url.searchParams.set("runId", runId);
  return GET(new NextRequest(url), { params: Promise.resolve({ code }) });
}

describe("run lookup on shared Wi-Fi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(rateLimit).mockResolvedValue(new NextResponse(null, { status: 429 }));
    vi.mocked(getRunByCode).mockResolvedValue({ id, sessionCode: code } as NonNullable<Awaited<ReturnType<typeof getRunByCode>>>);
  });

  it("assigns separate lookup budgets to browsers even without an IP", async () => {
    for (let i = 0; i < 2; i++) {
      const response = await read();
      expect(response.status).toBe(429);
      const key = vi.mocked(rateLimit).mock.calls[i][2]?.key;
      expect(key).toBeTruthy();
      expect(response.headers.get("set-cookie")).toContain(`pr-guest=${key}`);
    }
    const calls = vi.mocked(rateLimit).mock.calls;
    expect(calls[0][2]?.key).not.toBe(calls[1][2]?.key);
    expect(getRunByCode).not.toHaveBeenCalled();
  });

  it("does not charge live refreshes for a known code and ID", async () => {
    expect((await read(id)).status).toBe(200);
    expect(rateLimit).not.toHaveBeenCalled();
  });

  it("reveals no run for an invalid or mismatched ID", async () => {
    expect((await read("invalid")).status).toBe(404);
    expect((await read("f4277364-9634-47da-89da-315b3f748902")).status).toBe(404);
  });
});

describe("guest join spam protection", () => {
  function submit(cookie: string, sessionCode = code, mode = "self_join") {
    const request = new NextRequest(`https://example.test/api/runs/${sessionCode}/queue`, {
      method: "POST",
      headers: { cookie, "x-forwarded-for": "203.0.113.8" },
      // Invalid names exercise the spam guard without writing to a database.
      body: JSON.stringify({ displayName: "Sam123", mode }),
    });
    return POST(request, { params: Promise.resolve({ code: sessionCode }) });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(rateLimit).mockResolvedValue(null);
  });

  it("limits the eleventh attempt only for that browser and run", async () => {
    const { RATE_LIMITS } = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
    expect(RATE_LIMITS.guestJoin).toEqual({ limit: 10, window: "1 m" });
    const counts = new Map<string, number>();
    vi.mocked(rateLimit).mockImplementation(async (_req, policy, opts) => {
      expect(policy).toBe("guestJoin");
      const bucket = `${opts?.key}:${opts?.scope}`;
      const count = (counts.get(bucket) ?? 0) + 1;
      counts.set(bucket, count);
      return count > RATE_LIMITS.guestJoin.limit ? new NextResponse(null, { status: 429 }) : null;
    });
    const first = await submit("");
    const key = first.cookies.get("pr-guest");
    expect(key?.httpOnly).toBe(true);
    const cookie = `pr-guest=${key?.value}`;
    for (let i = 1; i < 10; i++) expect((await submit(cookie)).status).toBe(400);
    expect((await submit(cookie, "abc234")).status).toBe(429);
    expect((await submit("", code)).status).toBe(400);
    expect((await submit(cookie, "XYZ-456")).status).toBe(400);
  });

  it("keeps host actions out of the guest limit", async () => {
    for (const mode of ["host_add", "host_self"]) {
      expect((await submit("", code, mode)).status).toBe(400);
    }
    expect(rateLimit).not.toHaveBeenCalled();
  });
});
