import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { POST } from "@/app/api/feedback/route";
import { rateLimit } from "@/lib/rate-limit";
import { createFeedback, notifyOwnerOfFeedback } from "@/services/feedback.service";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  after: vi.fn<(task: () => Promise<void>) => void>(),
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: mocks.after,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn() }));
vi.mock("@/services/feedback.service", () => ({
  createFeedback: vi.fn(),
  notifyOwnerOfFeedback: vi.fn(),
}));
// The real response helper imports every service, and with them the Drizzle client.
vi.mock("@/db", () => ({ db: {} }));

const tooMany = () => new NextResponse(null, { status: 429 });

function post(body: string): Promise<Response> {
  return POST(new Request("https://example.test/api/feedback", { method: "POST", body }));
}

const body = JSON.stringify({
  kind: "bug",
  message: " It broke ",
  contactEmail: "typed@example.test",
  page: "/runs/ABC-234/game?gameId=1",
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: null } });
  vi.mocked(rateLimit).mockResolvedValue(null);
  vi.mocked(createFeedback).mockResolvedValue({ id: "feedback-1" });
});

describe("POST /api/feedback", () => {
  it("stores a guest's feedback with the email they typed", async () => {
    const res = await post(body);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, data: { id: "feedback-1" } });
    expect(createFeedback).toHaveBeenCalledWith({
      userId: null,
      kind: "bug",
      message: "It broke",
      contactEmail: "typed@example.test",
      page: "/runs/:code/game",
    });
  });

  it("takes a signed-in user's email from the session, not the body", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1", email: "me@example.test" } } });

    await post(body);

    expect(rateLimit).toHaveBeenCalledWith(expect.anything(), "feedback", { userId: "user-1" });
    expect(createFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", contactEmail: "me@example.test" }),
    );
  });

  it("rejects invalid JSON and invalid fields as VALIDATION", async () => {
    for (const bad of ["{", JSON.stringify({ kind: "bug", message: " " })]) {
      const res = await post(bad);
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("VALIDATION");
    }
    expect(createFeedback).not.toHaveBeenCalled();
  });

  it("stops at the rate limit before reading the body", async () => {
    vi.mocked(rateLimit).mockResolvedValueOnce(tooMany());

    expect((await post("{")).status).toBe(429);
    expect(createFeedback).not.toHaveBeenCalled();
  });

  it("emails the owner after the response, within one global budget", async () => {
    await post(body);
    expect(notifyOwnerOfFeedback).not.toHaveBeenCalled();

    const [task] = mocks.after.mock.calls[0];
    await task();
    expect(rateLimit).toHaveBeenLastCalledWith(expect.anything(), "feedbackEmail", { key: "global" });
    expect(notifyOwnerOfFeedback).toHaveBeenCalledTimes(1);

    vi.mocked(rateLimit).mockResolvedValueOnce(tooMany());
    await task();
    expect(notifyOwnerOfFeedback).toHaveBeenCalledTimes(1);
  });
});
