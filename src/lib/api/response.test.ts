import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import * as Sentry from "@sentry/nextjs";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  DuplicateScoreError,
  GameCompletedError,
  GameNotFoundError,
  InvalidEntryIdsError,
  InvalidRosterError,
  PlayerNotInGameError,
  PlayerUnavailableError,
  WinnerRequiredError,
} from "@/services/game.service";
import {
  CourtHasHistoryError,
  CourtLimitError,
  CourtNotFoundError,
  CourtOccupiedError,
  LastCourtError,
} from "@/services/court.service";
import {
  HostAlreadyHasActiveRunError,
  RunModeNotSupportedError,
  RunNotFoundError,
  RunCompletedError,
} from "@/services/run.service";
import {
  InviteExpiredError,
  InviteNotFoundError,
  InviteUsedError,
} from "@/services/invite.service";
import {
  AlreadyHostError,
  HostNotApprovedError,
  HostRequestAlreadyDecidedError,
  HostRequestDeniedError,
  HostRequestNotFoundError,
  HostRequestPendingError,
} from "@/services/host-request.service";
import {
  AlreadyInQueueError,
  QueueFullError,
  QueueNameTakenError,
  QueueOrderStaleError,
} from "@/services/queue.service";
import { ProfileNotFoundError } from "@/services/profile.service";
import { InvalidAvatarError } from "@/lib/supabase/avatar-storage";
import { InvalidPaymentQrError } from "@/lib/supabase/payment-qr-storage";

// The services import the Drizzle client, which reads DATABASE_URL and opens a pool at import time.
vi.mock("@/db", () => ({ db: {} }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

describe("apiSuccess", () => {
  it("wraps data in the ok envelope with status 200", async () => {
    const res = apiSuccess({ id: 1 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, data: { id: 1 } });
  });

  it("uses a custom status", async () => {
    const res = apiSuccess({ created: true }, 201);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, data: { created: true } });
  });

  it("keeps null data in the envelope", async () => {
    expect(await apiSuccess(null).json()).toEqual({ ok: true, data: null });
  });
});

describe("apiError", () => {
  it("wraps code and message in the failure envelope, defaulting to 500", async () => {
    const res = apiError("BOOM", "It broke");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: { code: "BOOM", message: "It broke" } });
  });

  it("uses a custom status and includes details when given", async () => {
    const res = apiError("BAD", "Nope", 400, { field: "name" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      ok: false,
      error: { code: "BAD", message: "Nope", details: { field: "name" } },
    });
  });
});

describe("handleApiError", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const cases: Array<[string, () => Error, string, number]> = [
    ["InvalidEntryIdsError", () => new InvalidEntryIdsError(), "INVALID_ENTRY_IDS", 400],
    ["GameNotFoundError", () => new GameNotFoundError(), "GAME_NOT_FOUND", 404],
    ["RunNotFoundError", () => new RunNotFoundError(), "NOT_FOUND", 404],
    ["HostAlreadyHasActiveRunError", () => new HostAlreadyHasActiveRunError(), "HOST_HAS_ACTIVE_RUN", 409],
    ["RunModeNotSupportedError", () => new RunModeNotSupportedError(), "MODE_NOT_SUPPORTED", 409],
    ["GameCompletedError", () => new GameCompletedError(), "GAME_COMPLETED", 409],
    ["PlayerNotInGameError", () => new PlayerNotInGameError(), "PLAYER_NOT_IN_GAME", 422],
    ["CourtNotFoundError", () => new CourtNotFoundError(), "COURT_NOT_FOUND", 404],
    ["CourtOccupiedError", () => new CourtOccupiedError(), "COURT_OCCUPIED", 409],
    ["PlayerUnavailableError", () => new PlayerUnavailableError(), "PLAYER_UNAVAILABLE", 409],
    ["InvalidRosterError", () => new InvalidRosterError(), "INVALID_ROSTER", 422],
    ["WinnerRequiredError", () => new WinnerRequiredError(), "WINNER_REQUIRED", 422],
    ["LastCourtError", () => new LastCourtError(), "LAST_COURT", 409],
    ["CourtLimitError", () => new CourtLimitError(), "COURT_LIMIT", 409],
    ["CourtHasHistoryError", () => new CourtHasHistoryError(), "COURT_HAS_HISTORY", 409],
    ["RunCompletedError", () => new RunCompletedError(), "RUN_COMPLETED", 409],
    ["DuplicateScoreError", () => new DuplicateScoreError(), "DUPLICATE_SCORE", 409],
    ["InviteNotFoundError", () => new InviteNotFoundError(), "INVITE_NOT_FOUND", 404],
    ["InviteExpiredError", () => new InviteExpiredError(), "INVITE_EXPIRED", 410],
    ["InviteUsedError", () => new InviteUsedError(), "INVITE_USED", 410],
    ["HostNotApprovedError", () => new HostNotApprovedError(), "HOST_NOT_APPROVED", 403],
    ["AlreadyHostError", () => new AlreadyHostError(), "ALREADY_HOST", 409],
    ["HostRequestPendingError", () => new HostRequestPendingError(), "HOST_REQUEST_PENDING", 409],
    ["HostRequestDeniedError", () => new HostRequestDeniedError(), "HOST_REQUEST_DENIED", 403],
    ["HostRequestNotFoundError", () => new HostRequestNotFoundError(), "HOST_REQUEST_NOT_FOUND", 404],
    [
      "HostRequestAlreadyDecidedError",
      () => new HostRequestAlreadyDecidedError("approved"),
      "HOST_REQUEST_ALREADY_DECIDED",
      409,
    ],
    ["AlreadyInQueueError", () => new AlreadyInQueueError(), "ALREADY_IN_QUEUE", 409],
    ["QueueNameTakenError", () => new QueueNameTakenError(), "NAME_TAKEN", 409],
    ["QueueOrderStaleError", () => new QueueOrderStaleError(), "QUEUE_ORDER_STALE", 409],
    ["QueueFullError (active)", () => new QueueFullError("active"), "QUEUE_FULL", 409],
    ["QueueFullError (total)", () => new QueueFullError("total"), "QUEUE_FULL", 409],
    ["ProfileNotFoundError", () => new ProfileNotFoundError(), "PROFILE_NOT_FOUND", 404],
    ["InvalidAvatarError", () => new InvalidAvatarError("Too large"), "INVALID_AVATAR", 422],
    ["InvalidPaymentQrError", () => new InvalidPaymentQrError("Bad type"), "INVALID_PAYMENT_QR", 422],
  ];

  it.each(cases)("maps %s to %s (%i)", async (_name, make, code, status) => {
    const err = make();
    const res = handleApiError(err);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ ok: false, error: { code, message: err.message } });
  });

  it("maps a ZodError to a 400 VALIDATION with the flattened field errors", async () => {
    const parsed = z.object({ name: z.string().min(1) }).safeParse({ name: "" });
    if (parsed.success) throw new Error("expected the schema to reject the input");

    const res = handleApiError(parsed.error);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toMatchObject({ ok: false, error: { code: "VALIDATION", message: "Invalid request payload" } });
    expect(body.ok === false && body.error.details).toEqual({
      formErrors: [],
      fieldErrors: { name: [expect.any(String)] },
    });
  });

  it("passes the service error message through to the client", async () => {
    const body = await handleApiError(new QueueFullError("total")).json();
    expect(body.ok === false && body.error.message).toBe("This run has reached its player limit.");
  });

  it("hides internals of unrecognized errors behind a generic 500 and logs them", async () => {
    const secret = new Error("connection to db.internal.example failed: password=hunter2");
    const res = handleApiError(secret);

    expect(res.status).toBe(500);
    const text = JSON.stringify(await res.json());
    expect(text).toContain("INTERNAL");
    expect(text).toContain("Internal server error");
    expect(text).not.toContain("hunter2");
    expect(console.error).toHaveBeenCalledWith(secret);
    expect(Sentry.captureException).toHaveBeenCalledWith(secret);
  });

  it("does not report mapped service errors to Sentry", () => {
    handleApiError(new RunNotFoundError());
    handleApiError(new QueueFullError("total"));
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it("treats non-Error throwables as internal failures", async () => {
    const res = handleApiError("a string was thrown");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: "Internal server error" },
    });
  });

  it("does not map a plain Error that merely shares a service error name", () => {
    const impostor = new Error("Run not found");
    impostor.name = "RunNotFoundError";
    expect(handleApiError(impostor).status).toBe(500);
  });
});
