import { beforeEach, describe, expect, it, vi } from "vitest";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { hostRequests, runs } from "@/db/schema";
import * as emailService from "@/services/email.service";
import {
  AlreadyHostError,
  HostRequestAlreadyDecidedError,
  HostRequestDeniedError,
  HostRequestNotFoundError,
  HostRequestPendingError,
  createHostRequest,
  ensureHostRequest,
  getDecisionPreview,
  getHostStatus,
  revokeHostRequest,
} from "@/services/host-request.service";
import { resetDatabase } from "./admin";
import { createRunRow, createUser } from "./factory";

vi.mock("@/services/email.service", () => ({
  sendHostRequestAdminEmail: vi.fn().mockResolvedValue(undefined),
  sendHostDeniedEmail: vi.fn().mockResolvedValue(undefined),
}));

const sendAdminEmail = vi.mocked(emailService.sendHostRequestAdminEmail);
const sendDeniedEmail = vi.mocked(emailService.sendHostDeniedEmail);

beforeEach(async () => {
  await resetDatabase();
  vi.clearAllMocks();
});

async function rowsFor(userId: string) {
  return db
    .select()
    .from(hostRequests)
    .where(eq(hostRequests.userId, userId))
    .orderBy(asc(hostRequests.createdAt));
}

async function insertRow(userId: string, status: "pending" | "approved" | "denied") {
  const [row] = await db
    .insert(hostRequests)
    .values({ userId, displayName: "Legacy", email: null, status })
    .returning();
  return row;
}

describe("createHostRequest", () => {
  it("approves immediately and lets the trigger stamp decided_at", async () => {
    const user = await createUser("sam");

    const result = await createHostRequest(user.id, "Sam", user.email);

    expect(result).toEqual({ status: "approved" });
    const rows = await rowsFor(user.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: "approved", displayName: "Sam", email: user.email });
    expect(rows[0].decidedAt).toBeInstanceOf(Date);
    expect(await getHostStatus(user.id)).toBe("approved");
  });

  it("notifies the owner with the new request id", async () => {
    const user = await createUser("sam");

    await createHostRequest(user.id, "Sam", user.email);

    const [row] = await rowsFor(user.id);
    expect(sendAdminEmail).toHaveBeenCalledTimes(1);
    expect(sendAdminEmail).toHaveBeenCalledWith({
      requestId: row.id,
      displayName: "Sam",
      email: user.email,
    });
  });

  it("still approves when the owner notification fails", async () => {
    const user = await createUser("sam");
    sendAdminEmail.mockRejectedValueOnce(new Error("resend is down"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(createHostRequest(user.id, "Sam", user.email)).resolves.toEqual({
      status: "approved",
    });

    expect(await getHostStatus(user.id)).toBe("approved");
    errorSpy.mockRestore();
  });

  it("throws AlreadyHostError for an approved host without adding a row or an email", async () => {
    const user = await createUser("sam");
    await createHostRequest(user.id, "Sam", user.email);
    vi.clearAllMocks();

    await expect(createHostRequest(user.id, "Sam", user.email)).rejects.toBeInstanceOf(
      AlreadyHostError,
    );

    expect(await rowsFor(user.id)).toHaveLength(1);
    expect(sendAdminEmail).not.toHaveBeenCalled();
  });

  it("creates exactly one approved row for concurrent requests", async () => {
    const user = await createUser("sam");

    const results = await Promise.allSettled(
      [1, 2, 3].map(() => createHostRequest(user.id, "Sam", user.email)),
    );

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) {
      if (r.status === "rejected") expect(r.reason).toBeInstanceOf(AlreadyHostError);
    }
    const rows = await rowsFor(user.id);
    expect(rows.map((r) => r.status)).toEqual(["approved"]);
    expect(sendAdminEmail).toHaveBeenCalledTimes(1);
  });

  it("keeps a revoked user denied: no new row, no approval, no email", async () => {
    const user = await createUser("sam");
    await insertRow(user.id, "denied");

    await expect(createHostRequest(user.id, "Sam", user.email)).rejects.toBeInstanceOf(
      HostRequestDeniedError,
    );

    const rows = await rowsFor(user.id);
    expect(rows.map((r) => r.status)).toEqual(["denied"]);
    expect(await getHostStatus(user.id)).toBe("denied");
    expect(sendAdminEmail).not.toHaveBeenCalled();
  });

  it("leaves a legacy pending request pending", async () => {
    const user = await createUser("sam");
    await insertRow(user.id, "pending");

    await expect(createHostRequest(user.id, "Sam", user.email)).rejects.toBeInstanceOf(
      HostRequestPendingError,
    );

    expect(await getHostStatus(user.id)).toBe("pending");
    expect(await rowsFor(user.id)).toHaveLength(1);
  });
});

describe("ensureHostRequest", () => {
  it("approves a new host and is a no-op the second time", async () => {
    const user = await createUser("sam");

    await ensureHostRequest(user.id, "Sam", user.email);
    await ensureHostRequest(user.id, "Sam", user.email);

    const rows = await rowsFor(user.id);
    expect(rows.map((r) => r.status)).toEqual(["approved"]);
    expect(sendAdminEmail).toHaveBeenCalledTimes(1);
  });

  it("silently skips a revoked user", async () => {
    const user = await createUser("sam");
    await insertRow(user.id, "denied");

    await expect(ensureHostRequest(user.id, "Sam", user.email)).resolves.toBeUndefined();

    const rows = await rowsFor(user.id);
    expect(rows.map((r) => r.status)).toEqual(["denied"]);
    expect(sendAdminEmail).not.toHaveBeenCalled();
  });

  it("silently skips a legacy pending request", async () => {
    const user = await createUser("sam");
    await insertRow(user.id, "pending");

    await expect(ensureHostRequest(user.id, "Sam", user.email)).resolves.toBeUndefined();

    expect(await getHostStatus(user.id)).toBe("pending");
  });
});

describe("getHostStatus", () => {
  it("is none without a request", async () => {
    const user = await createUser("sam");
    expect(await getHostStatus(user.id)).toBe("none");
  });

  it("lets an approved row win over an older denied one", async () => {
    const user = await createUser("sam");
    await insertRow(user.id, "denied");
    await insertRow(user.id, "approved");

    expect(await getHostStatus(user.id)).toBe("approved");
  });
});

describe("revokeHostRequest", () => {
  it("flips an approved host to denied so they are no longer approved", async () => {
    const user = await createUser("sam");
    await createHostRequest(user.id, "Sam", user.email);
    const [approved] = await rowsFor(user.id);

    const result = await revokeHostRequest(approved.id);

    expect(result).toEqual({ status: "denied" });
    const [revoked] = await rowsFor(user.id);
    expect(revoked.status).toBe("denied");
    expect(revoked.decidedAt).toEqual(approved.decidedAt);
    expect(await getHostStatus(user.id)).toBe("denied");
    expect(sendDeniedEmail).toHaveBeenCalledWith({ to: user.email, displayName: "Sam" });
  });

  it("reports an already revoked request on the second call without emailing again", async () => {
    const user = await createUser("sam");
    await createHostRequest(user.id, "Sam", user.email);
    const [row] = await rowsFor(user.id);
    await revokeHostRequest(row.id);
    sendDeniedEmail.mockClear();

    const second = revokeHostRequest(row.id);

    await expect(second).rejects.toBeInstanceOf(HostRequestAlreadyDecidedError);
    await expect(second).rejects.toMatchObject({ status: "denied" });
    expect(sendDeniedEmail).not.toHaveBeenCalled();
    expect(await getHostStatus(user.id)).toBe("denied");
  });

  it("throws not found for an unknown request", async () => {
    await expect(
      revokeHostRequest("00000000-0000-4000-8000-000000000000"),
    ).rejects.toBeInstanceOf(HostRequestNotFoundError);
  });

  it("keeps the user revoked when they try to host again", async () => {
    const user = await createUser("sam");
    await createHostRequest(user.id, "Sam", user.email);
    const [row] = await rowsFor(user.id);
    await revokeHostRequest(row.id);

    await expect(createHostRequest(user.id, "Sam", user.email)).rejects.toBeInstanceOf(
      HostRequestDeniedError,
    );

    expect(await rowsFor(user.id)).toHaveLength(1);
  });

  it("denies a legacy pending request and stamps decided_at", async () => {
    const user = await createUser("sam");
    const pending = await insertRow(user.id, "pending");
    expect(pending.decidedAt).toBeNull();

    await revokeHostRequest(pending.id);

    const [row] = await rowsFor(user.id);
    expect(row.status).toBe("denied");
    expect(row.decidedAt).toBeInstanceOf(Date);
  });

  it("does not email a user without an address", async () => {
    const user = await createUser("sam");
    await createHostRequest(user.id, "Sam", null);
    const [row] = await rowsFor(user.id);

    await revokeHostRequest(row.id);

    expect(sendDeniedEmail).not.toHaveBeenCalled();
  });

  it("leaves a run the host already has open running", async () => {
    const host = await createUser("sam");
    await createHostRequest(host.id, "Sam", host.email);
    const { run } = await createRunRow(host.id, { status: "active" });
    const [row] = await rowsFor(host.id);

    await revokeHostRequest(row.id);

    const [after] = await db.select({ status: runs.status }).from(runs).where(eq(runs.id, run.id));
    expect(after.status).toBe("active");
    expect(await getHostStatus(host.id)).toBe("denied");
  });
});

describe("getDecisionPreview", () => {
  it("returns the request details and its current status", async () => {
    const user = await createUser("sam");
    await createHostRequest(user.id, "Sam", user.email);
    const [row] = await rowsFor(user.id);

    expect(await getDecisionPreview(row.id)).toEqual({
      displayName: "Sam",
      email: user.email,
      status: "approved",
    });

    await revokeHostRequest(row.id);
    expect((await getDecisionPreview(row.id)).status).toBe("denied");
  });

  it("throws not found for an unknown request", async () => {
    await expect(
      getDecisionPreview("00000000-0000-4000-8000-000000000000"),
    ).rejects.toBeInstanceOf(HostRequestNotFoundError);
  });
});
