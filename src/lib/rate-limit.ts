import "server-only";
import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/env";

// guestJoin is deliberately generous: court wifi / CGNAT puts many legit players behind one IP.
export const RATE_LIMITS = {
  guestJoin: { limit: 30, window: "1 m" },
  token: { limit: 20, window: "1 m" },
  hostRequest: { limit: 5, window: "1 h" },
  upload: { limit: 10, window: "1 h" },
  runCreate: { limit: 10, window: "1 h" },
  profileWrite: { limit: 30, window: "1 h" },
  score: { limit: 600, window: "1 m" },
  queueReorder: { limit: 120, window: "1 m" },
  runLookup: { limit: 600, window: "1 m" },
  passwordReset: { limit: 5, window: "1 h" },
  accountDelete: { limit: 3, window: "1 h" },
} as const;

export type RateLimitPolicy = keyof typeof RATE_LIMITS;

interface RateLimitOptions {
  userId?: string;
  scope?: string;
  // Overrides the IP / userId identifier, e.g. to limit per email address.
  key?: string;
}

// Server actions have no Request, only the headers() store.
type HeadersCarrier = { headers: Pick<Headers, "get"> };

let redis: Redis | undefined;
let warnedDisabled = false;
const limiters = new Map<RateLimitPolicy, Ratelimit>();

function clientIp(req: HeadersCarrier): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function getLimiter(policy: RateLimitPolicy): Ratelimit | null {
  const cached = limiters.get(policy);
  if (cached) return cached;

  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    if (!warnedDisabled) {
      warnedDisabled = true;
      console.warn("Rate limiting disabled: Upstash Redis env vars are not set");
    }
    return null;
  }

  redis ??= new Redis({ url, token });
  const { limit, window } = RATE_LIMITS[policy];
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, window),
    prefix: `pickleruns:rl:${policy}`,
    analytics: false,
    timeout: 1000,
  });
  limiters.set(policy, limiter);
  return limiter;
}

// Fails open: any Upstash problem allows the request rather than breaking the app.
export async function rateLimit(
  req: HeadersCarrier,
  policy: RateLimitPolicy,
  opts: RateLimitOptions = {},
): Promise<NextResponse | null> {
  try {
    const limiter = getLimiter(policy);
    if (!limiter) return null;

    const identifier = `${opts.key ?? opts.userId ?? clientIp(req)}${opts.scope ? `:${opts.scope}` : ""}`;
    const result = await limiter.limit(identifier);
    if (result.success) return null;

    const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please wait a moment and try again.",
        },
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfter),
          "X-RateLimit-Limit": String(result.limit),
          "X-RateLimit-Remaining": String(Math.max(0, result.remaining)),
        },
      },
    );
  } catch (err) {
    console.error("Rate limit check failed", err);
    return null;
  }
}
