import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { hostRequests } from "@/db/schema";
import { sendHostRequestAdminEmail, sendHostDeniedEmail } from "@/services/email.service";

export class HostNotApprovedError extends Error {
  constructor() {
    super("Hosting requires an approved request");
    this.name = "HostNotApprovedError";
  }
}

export class AlreadyHostError extends Error {
  constructor() {
    super("This account is already approved to host");
    this.name = "AlreadyHostError";
  }
}

export class HostRequestPendingError extends Error {
  constructor() {
    super("A host request is already pending");
    this.name = "HostRequestPendingError";
  }
}

export class HostRequestDeniedError extends Error {
  constructor() {
    super("Host access isn't available for this account. Contact support@pickleruns.website");
    this.name = "HostRequestDeniedError";
  }
}

export class HostRequestNotFoundError extends Error {
  constructor() {
    super("Host request not found");
    this.name = "HostRequestNotFoundError";
  }
}

export class HostRequestAlreadyDecidedError extends Error {
  constructor(public readonly status: "approved" | "denied") {
    super(`This host request was already ${status}`);
    this.name = "HostRequestAlreadyDecidedError";
  }
}

export type HostStatus = "none" | "pending" | "approved" | "denied";

export async function getHostStatus(userId: string): Promise<HostStatus> {
  const rows = await db
    .select({ status: hostRequests.status })
    .from(hostRequests)
    .where(eq(hostRequests.userId, userId));

  if (rows.some((r) => r.status === "approved")) return "approved";
  if (rows.some((r) => r.status === "pending")) return "pending";
  if (rows.some((r) => r.status === "denied")) return "denied";
  return "none";
}

async function notifyAdminOfNewHost(
  requestId: string,
  displayName: string,
  email: string | null,
): Promise<void> {
  try {
    await sendHostRequestAdminEmail({ requestId, displayName, email });
  } catch (err) {
    console.error("Host admin notification failed", err);
  }
}

// Hosting is granted on request. The row is inserted as pending and then
// approved so trg_stamp_host_request_decision stamps decided_at; app code must
// not write it. A denied row means the owner revoked this user, so it is
// never re-approved here.
export async function createHostRequest(
  userId: string,
  displayName: string,
  email: string | null,
): Promise<{ status: "approved" }> {
  const requestId = await db.transaction(async (tx) => {
    // uq_host_requests_one_pending stops covering this once a row leaves
    // pending, so concurrent requests are serialized per user instead.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}), 3)`);

    const existing = await tx
      .select({ status: hostRequests.status })
      .from(hostRequests)
      .where(eq(hostRequests.userId, userId));

    if (existing.some((r) => r.status === "approved")) throw new AlreadyHostError();
    if (existing.some((r) => r.status === "pending")) throw new HostRequestPendingError();
    if (existing.some((r) => r.status === "denied")) throw new HostRequestDeniedError();

    const [created] = await tx
      .insert(hostRequests)
      .values({ userId, displayName, email, status: "pending" })
      .returning({ id: hostRequests.id });

    await tx
      .update(hostRequests)
      .set({ status: "approved" })
      .where(eq(hostRequests.id, created.id));

    return created.id;
  });

  await notifyAdminOfNewHost(requestId, displayName, email);

  return { status: "approved" };
}

// Idempotent auto-grant for the sign-up-with-host-intent path. Called from the
// auth callback, so it must be safe to run more than once and never throw on
// "already a host" or "revoked" — same discipline as welcomeUserOnce.
export async function ensureHostRequest(
  userId: string,
  displayName: string,
  email: string | null,
): Promise<void> {
  try {
    await createHostRequest(userId, displayName, email);
  } catch (err) {
    if (
      err instanceof AlreadyHostError ||
      err instanceof HostRequestPendingError ||
      err instanceof HostRequestDeniedError
    ) {
      return;
    }
    throw err;
  }
}

export async function getDecisionPreview(requestId: string): Promise<{
  displayName: string;
  email: string | null;
  status: "pending" | "approved" | "denied";
}> {
  const [row] = await db
    .select({
      displayName: hostRequests.displayName,
      email: hostRequests.email,
      status: hostRequests.status,
    })
    .from(hostRequests)
    .where(eq(hostRequests.id, requestId));

  if (!row) throw new HostRequestNotFoundError();
  return row;
}

// Only ever moves a request to denied, so a leaked link cannot grant access.
// Runs the host already has open are left alone: this only gates new ones.
export async function revokeHostRequest(requestId: string): Promise<{ status: "denied" }> {
  const [updated] = await db
    .update(hostRequests)
    .set({ status: "denied" })
    .where(and(eq(hostRequests.id, requestId), inArray(hostRequests.status, ["approved", "pending"])))
    .returning({ displayName: hostRequests.displayName, email: hostRequests.email });

  if (!updated) {
    const [existing] = await db
      .select({ status: hostRequests.status })
      .from(hostRequests)
      .where(eq(hostRequests.id, requestId));
    if (!existing) throw new HostRequestNotFoundError();
    throw new HostRequestAlreadyDecidedError("denied");
  }

  if (updated.email) {
    try {
      await sendHostDeniedEmail({ to: updated.email, displayName: updated.displayName });
    } catch (err) {
      console.error("Host revoke email failed", err);
    }
  }

  return { status: "denied" };
}
