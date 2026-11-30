import { db } from "@/db";
import { users, queueEntries, runs, games, gamePlayers, scoreEvents, courts } from "@/db/schema";
import { and, eq, inArray, sql } from "drizzle-orm";

export class ProfileNotFoundError extends Error {
  constructor() {
    super("Profile not found");
    this.name = "ProfileNotFoundError";
  }
}

export type Profile = { id: string; displayName: string; avatarUrl: string | null };
export type FullProfile = Profile & { paymentQrUrl: string | null };

export async function getProfile(userId: string): Promise<FullProfile> {
  const [row] = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      avatarUrl: users.avatarUrl,
      paymentQrUrl: users.paymentQrUrl,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) throw new ProfileNotFoundError();
  return row;
}

export async function updateDisplayName(userId: string, displayName: string): Promise<Profile> {
  return db.transaction(async (tx) => {
    const now = new Date();
    const [row] = await tx
      .update(users)
      .set({ displayName, updatedAt: now })
      .where(eq(users.id, userId))
      .returning({ id: users.id, displayName: users.displayName, avatarUrl: users.avatarUrl });
    if (!row) throw new ProfileNotFoundError();

    await tx
      .update(queueEntries)
      .set({ displayName, updatedAt: now })
      .where(
        and(
          eq(queueEntries.userId, userId),
          inArray(
            queueEntries.runId,
            tx.select({ id: runs.id }).from(runs).where(inArray(runs.status, ["lobby", "active"])),
          ),
        ),
      );

    return row;
  });
}

export async function setAvatarUrl(userId: string, avatarUrl: string | null): Promise<void> {
  const updated = await db
    .update(users)
    .set({ avatarUrl, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ id: users.id });
  if (updated.length === 0) throw new ProfileNotFoundError();
}

export async function setPaymentQrUrl(userId: string, paymentQrUrl: string | null): Promise<void> {
  const updated = await db
    .update(users)
    .set({ paymentQrUrl, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ id: users.id });
  if (updated.length === 0) throw new ProfileNotFoundError();
}

export async function getPaymentQrForRun(runId: string): Promise<string | null> {
  const [row] = await db
    .select({ paymentQrUrl: users.paymentQrUrl })
    .from(runs)
    .innerJoin(users, eq(users.id, runs.hostId))
    .where(eq(runs.id, runId))
    .limit(1);
  return row?.paymentQrUrl ?? null;
}

// Erases the account and everything the user hosted. game_players and score_events reference
// queue_entries with ON DELETE RESTRICT, so rows go child-first; the cascade from auth.users only
// covers public.users, host_requests and Supabase's own tables.
export async function deleteAccount(userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const hosted = await tx.select({ id: runs.id }).from(runs).where(eq(runs.hostId, userId));
    const runIds = hosted.map((r) => r.id).sort();

    // Same keys and acquisition order as createGame/joinQueue so live scoring and queue joins
    // on these runs finish (or wait) before the rows disappear.
    for (const runId of runIds) {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${runId}))`);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${runId}), 2)`);
    }

    if (runIds.length > 0) {
      const gameIds = tx.select({ id: games.id }).from(games).where(inArray(games.runId, runIds));
      await tx.delete(scoreEvents).where(inArray(scoreEvents.gameId, gameIds));
      await tx.delete(gamePlayers).where(inArray(gamePlayers.gameId, gameIds));
      await tx.delete(games).where(inArray(games.runId, runIds));
      await tx.delete(queueEntries).where(inArray(queueEntries.runId, runIds));
      await tx.delete(courts).where(inArray(courts.runId, runIds));
      await tx.delete(runs).where(inArray(runs.id, runIds));
    }

    // invites are keyed by email, not user id, so they need the address before auth.users goes.
    await tx.execute(
      sql`DELETE FROM public.invites WHERE lower(email) = (SELECT lower(email) FROM auth.users WHERE id = ${userId})`,
    );
    // Cascades to public.users (and host_requests) and, via SET NULL, detaches the user's
    // queue entries in other hosts' runs.
    await tx.execute(sql`DELETE FROM auth.users WHERE id = ${userId}`);
  });
}
