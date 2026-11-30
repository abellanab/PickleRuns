import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type LimitResult = { success: boolean; limit: number; remaining: number; reset: number };

const mocks = vi.hoisted(() => ({
  limit: vi.fn<(identifier: string) => Promise<LimitResult>>(),
  limiterOptions: vi.fn(),
  slidingWindow: vi.fn(),
  redisOptions: vi.fn(),
}));

vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = mocks.slidingWindow;
    limit = mocks.limit;
    constructor(options: unknown) {
      mocks.limiterOptions(options);
    }
  },
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    constructor(options: unknown) {
      mocks.redisOptions(options);
    }
  },
}));

const UPSTASH_VARS = [
  "UPSTASH_REDIS_REST_URL",
  "UPSTASH_REDIS_REST_TOKEN",
  "KV_REST_API_URL",
  "KV_REST_API_TOKEN",
] as const;

// env.ts and rate-limit.ts memoize at module scope, so every test needs a fresh copy.
async function loadRateLimit() {
  vi.resetModules();
  return import("@/lib/rate-limit");
}

function configureUpstash() {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "dummy-token");
}

function request(headers: Record<string, string> = {}) {
  return { headers: new Headers(headers) };
}

beforeEach(() => {
  for (const name of UPSTASH_VARS) vi.stubEnv(name, undefined);
  mocks.limit.mockReset();
  mocks.limiterOptions.mockReset();
  mocks.slidingWindow.mockReset().mockReturnValue("sliding-window");
  mocks.redisOptions.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RATE_LIMITS", () => {
  it("defines a positive limit and a well-formed window for every policy", async () => {
    const { RATE_LIMITS } = await loadRateLimit();
    const policies = Object.entries(RATE_LIMITS);
    expect(policies.length).toBeGreaterThan(0);
    for (const [name, { limit, window }] of policies) {
      expect(Number.isInteger(limit) && limit > 0, `${name} limit`).toBe(true);
      expect(window, `${name} window`).toMatch(/^[1-9]\d* (s|m|h|d)$/);
    }
  });

  it("limits the abusable account endpoints more tightly than live scoring", async () => {
    const { RATE_LIMITS } = await loadRateLimit();
    expect(RATE_LIMITS.accountDelete.limit).toBeLessThan(RATE_LIMITS.score.limit);
    expect(RATE_LIMITS.passwordReset.limit).toBeLessThan(RATE_LIMITS.guestJoin.limit);
  });
});

describe("rateLimit when Upstash is not configured", () => {
  it("fails open without touching Redis and warns only once", async () => {
    const { rateLimit } = await loadRateLimit();

    expect(await rateLimit(request(), "guestJoin")).toBeNull();
    expect(await rateLimit(request(), "token")).toBeNull();

    expect(mocks.limit).not.toHaveBeenCalled();
    expect(mocks.redisOptions).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("treats a URL without a token as not configured", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    const { rateLimit } = await loadRateLimit();

    expect(await rateLimit(request(), "score")).toBeNull();
    expect(mocks.limit).not.toHaveBeenCalled();
  });
});

describe("rateLimit when Upstash is configured", () => {
  beforeEach(() => {
    configureUpstash();
    mocks.limit.mockResolvedValue({ success: true, limit: 30, remaining: 29, reset: 0 });
  });

  it("builds a sliding-window limiter from the policy with a per-policy prefix", async () => {
    const { rateLimit, RATE_LIMITS } = await loadRateLimit();

    await rateLimit(request(), "hostRequest");

    expect(mocks.redisOptions).toHaveBeenCalledWith({
      url: "https://example.upstash.io",
      token: "dummy-token",
    });
    expect(mocks.slidingWindow).toHaveBeenCalledWith(
      RATE_LIMITS.hostRequest.limit,
      RATE_LIMITS.hostRequest.window,
    );
    expect(mocks.limiterOptions).toHaveBeenCalledWith(
      expect.objectContaining({ prefix: "pickleruns:rl:hostRequest", limiter: "sliding-window" }),
    );
  });

  it("falls back to the KV_REST_API_* variables injected by the Vercel integration", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", undefined);
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", undefined);
    vi.stubEnv("KV_REST_API_URL", "https://kv.example.io");
    vi.stubEnv("KV_REST_API_TOKEN", "kv-token");
    const { rateLimit } = await loadRateLimit();

    await rateLimit(request(), "token");

    expect(mocks.redisOptions).toHaveBeenCalledWith({ url: "https://kv.example.io", token: "kv-token" });
  });

  it("reuses one limiter per policy", async () => {
    const { rateLimit } = await loadRateLimit();

    await rateLimit(request(), "score");
    await rateLimit(request(), "score");
    await rateLimit(request(), "token");

    expect(mocks.limiterOptions).toHaveBeenCalledTimes(2);
  });

  it("allows the request (returns null) while under the limit", async () => {
    const { rateLimit } = await loadRateLimit();
    expect(await rateLimit(request(), "guestJoin")).toBeNull();
  });

  describe("identifier", () => {
    async function identifierFor(
      headers: Record<string, string>,
      opts?: { userId?: string; scope?: string; key?: string },
    ) {
      const { rateLimit } = await loadRateLimit();
      await rateLimit(request(headers), "guestJoin", opts);
      return mocks.limit.mock.calls[0][0];
    }

    it("uses the first x-forwarded-for address, trimmed", async () => {
      expect(await identifierFor({ "x-forwarded-for": " 203.0.113.7 , 10.0.0.1" })).toBe("203.0.113.7");
    });

    it("falls back to x-real-ip, then to unknown", async () => {
      expect(await identifierFor({ "x-real-ip": " 198.51.100.4 " })).toBe("198.51.100.4");
      mocks.limit.mockClear();
      expect(await identifierFor({})).toBe("unknown");
    });

    it("prefers the user id over the IP", async () => {
      expect(await identifierFor({ "x-forwarded-for": "203.0.113.7" }, { userId: "user-1" })).toBe("user-1");
    });

    it("prefers an explicit key over both user id and IP", async () => {
      expect(
        await identifierFor({ "x-forwarded-for": "203.0.113.7" }, { userId: "user-1", key: "a@b.com" }),
      ).toBe("a@b.com");
    });

    it("appends the scope so one caller gets a separate budget per resource", async () => {
      expect(await identifierFor({ "x-forwarded-for": "203.0.113.7" }, { scope: "ABC-234" })).toBe(
        "203.0.113.7:ABC-234",
      );
      mocks.limit.mockClear();
      expect(await identifierFor({}, { userId: "user-1", scope: "ABC-234" })).toBe("user-1:ABC-234");
    });
  });

  describe("when the limit is exceeded", () => {
    beforeEach(() => {
      vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    });

    it("returns a 429 envelope with rate limit headers", async () => {
      mocks.limit.mockResolvedValue({ success: false, limit: 30, remaining: 0, reset: 1_030_500 });
      const { rateLimit } = await loadRateLimit();

      const res = await rateLimit(request(), "guestJoin");

      expect(res?.status).toBe(429);
      expect(res?.headers.get("Retry-After")).toBe("31");
      expect(res?.headers.get("X-RateLimit-Limit")).toBe("30");
      expect(res?.headers.get("X-RateLimit-Remaining")).toBe("0");
      expect(await res?.json()).toEqual({
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please wait a moment and try again.",
        },
      });
    });

    it("never advertises a Retry-After below one second or negative remaining", async () => {
      mocks.limit.mockResolvedValue({ success: false, limit: 5, remaining: -2, reset: 999_000 });
      const { rateLimit } = await loadRateLimit();

      const res = await rateLimit(request(), "passwordReset");

      expect(res?.headers.get("Retry-After")).toBe("1");
      expect(res?.headers.get("X-RateLimit-Remaining")).toBe("0");
    });
  });

  it("fails open when the limiter throws", async () => {
    mocks.limit.mockRejectedValue(new Error("redis timeout"));
    const { rateLimit } = await loadRateLimit();

    expect(await rateLimit(request(), "score")).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});
