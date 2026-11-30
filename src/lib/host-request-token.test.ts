import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "test-secret-that-is-at-least-32-characters-long";
const WEEK_SECONDS = 7 * 24 * 60 * 60;

function stubHostRequestEnv(secret: string) {
  vi.stubEnv("HOST_REQUEST_ADMIN_EMAIL", "admin@example.com");
  vi.stubEnv("HOST_REQUEST_DECISION_SECRET", secret);
  vi.stubEnv("APP_URL", "https://example.com");
}

// env.ts memoizes the secret at module scope, so a different secret needs a fresh module graph.
async function loadTokens() {
  vi.resetModules();
  return import("@/lib/host-request-token");
}

function forgeToken(payload: unknown, secret = SECRET): string {
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(payloadB64).digest("base64url");
  return `${payloadB64}.${signature}`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  stubHostRequestEnv(SECRET);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-15T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("signDecisionToken / verifyDecisionToken", () => {
  it("round-trips the request id", async () => {
    const { signDecisionToken, verifyDecisionToken } = await loadTokens();
    expect(verifyDecisionToken(signDecisionToken("req-123"))).toBe("req-123");
  });

  it("produces a payload.signature token that is URL-safe", async () => {
    const { signDecisionToken } = await loadTokens();
    const token = signDecisionToken("req-123");
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  });

  it("embeds a seven day expiry", async () => {
    const { signDecisionToken, DECISION_TOKEN_TTL_DAYS } = await loadTokens();
    const [payloadB64] = signDecisionToken("req-123").split(".");
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    expect(payload).toEqual({ id: "req-123", exp: nowSeconds() + WEEK_SECONDS });
    expect(DECISION_TOKEN_TTL_DAYS * 24 * 60 * 60).toBe(WEEK_SECONDS);
  });

  it("stays valid until the expiry second and is rejected after it", async () => {
    const { signDecisionToken, verifyDecisionToken } = await loadTokens();
    const token = signDecisionToken("req-123");

    vi.advanceTimersByTime(WEEK_SECONDS * 1000);
    expect(verifyDecisionToken(token)).toBe("req-123");

    vi.advanceTimersByTime(1000);
    expect(verifyDecisionToken(token)).toBeNull();
  });

  it("rejects a token whose payload was swapped for another request id", async () => {
    const { signDecisionToken, verifyDecisionToken } = await loadTokens();
    const [, signature] = signDecisionToken("req-123").split(".");
    const evilPayload = Buffer.from(
      JSON.stringify({ id: "req-999", exp: nowSeconds() + WEEK_SECONDS }),
    ).toString("base64url");

    expect(verifyDecisionToken(`${evilPayload}.${signature}`)).toBeNull();
  });

  it("rejects a token with a tampered signature", async () => {
    const { signDecisionToken, verifyDecisionToken } = await loadTokens();
    const [payloadB64, signature] = signDecisionToken("req-123").split(".");
    // The last base64url char carries padding bits, so flip the first one to change the decoded bytes.
    const flipped = `${signature.startsWith("A") ? "B" : "A"}${signature.slice(1)}`;

    expect(verifyDecisionToken(`${payloadB64}.${flipped}`)).toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const { signDecisionToken } = await loadTokens();
    const token = signDecisionToken("req-123");

    stubHostRequestEnv("another-secret-that-is-at-least-32-chars-long");
    const { verifyDecisionToken } = await loadTokens();

    expect(verifyDecisionToken(token)).toBeNull();
  });

  it("accepts a correctly signed hand-built token (sanity check for the forge helper)", async () => {
    const { verifyDecisionToken } = await loadTokens();
    expect(verifyDecisionToken(forgeToken({ id: "req-1", exp: nowSeconds() + 60 }))).toBe("req-1");
  });

  it.each([
    ["an empty string", ""],
    ["no separator", "abcdef"],
    ["three segments", "a.b.c"],
    ["an empty signature", "payload."],
    ["an empty payload", ".signature"],
    ["non-base64 garbage", "!!!.???"],
  ])("rejects %s without throwing", async (_label, token) => {
    const { verifyDecisionToken } = await loadTokens();
    expect(verifyDecisionToken(token)).toBeNull();
  });

  it("rejects correctly signed payloads with the wrong shape", async () => {
    const { verifyDecisionToken } = await loadTokens();
    const exp = nowSeconds() + 60;

    expect(verifyDecisionToken(forgeToken({ id: 42, exp }))).toBeNull();
    expect(verifyDecisionToken(forgeToken({ id: "req-1", exp: String(exp) }))).toBeNull();
    expect(verifyDecisionToken(forgeToken({ id: "req-1" }))).toBeNull();
    expect(verifyDecisionToken(forgeToken(null))).toBeNull();
    expect(verifyDecisionToken(forgeToken("req-1"))).toBeNull();
  });

  it("rejects a correctly signed token that is already expired", async () => {
    const { verifyDecisionToken } = await loadTokens();
    expect(verifyDecisionToken(forgeToken({ id: "req-1", exp: nowSeconds() - 1 }))).toBeNull();
  });
});
