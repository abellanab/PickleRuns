import { db } from "@/db";
import { queueEntries, games, gamePlayers, courts, users, runs } from "@/db/schema";
import { eq, and, ne, sql, inArray, asc } from "drizzle-orm";
import type { QueueEntry } from "@/types/db";

// Bound queue_entries growth per run: active limits flooding, total limits join/remove churn.
export const MAX_ACTIVE_QUEUE_ENTRIES = 64;
export const MAX_TOTAL_QUEUE_ENTRIES = 300;

export class QueueFullError extends Error {
  constructor(reason: "active" | "total") {
    super(
      reason === "active"
        ? "This run is full. Ask the host to make room."
        : "This run has reached its player limit.",
    );
    this.name = "QueueFullError";
  }
}

export class QueueOrderStaleError extends Error {
  constructor() {
    super("Queue changed, refresh and try again");
    this.name = "QueueOrderStaleError";
  }
}

export class AlreadyInQueueError extends Error {
  constructor() {
    super("You are already in this run");
    this.name = "AlreadyInQueueError";
  }
}

async function assertQueueHasRoom(tx: Pick<typeof db, "select">, runId: string) {
  const [counts] = await tx
    .select({
      active: sql<number>`count(*) FILTER (WHERE ${queueEntries.status} <> 'removed')`.mapWith(Number),
      total: sql<number>`count(*)`.mapWith(Number),
    })
    .from(queueEntries)
    .where(eq(queueEntries.runId, runId));
  if (counts.total >= MAX_TOTAL_QUEUE_ENTRIES) throw new QueueFullError("total");
  if (counts.active >= MAX_ACTIVE_QUEUE_ENTRIES) throw new QueueFullError("active");
}

// Requires `runs` to be joined on queue_entries.run_id.
export const isHostEntry = sql<boolean>`COALESCE(${queueEntries.userId} = ${runs.hostId}, false)`;

export async function joinQueue(
  runId: string,
  displayName: string,
  userId?: string | null,
) {
  return db.transaction(async (tx) => {
    // Per-run advisory lock (two-int4 space — distinct from the game-creation lock)
    // Serializes concurrent joins so two callers can't both read the same max position
    // and produce a duplicate.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${runId}), 2)`);

    await assertQueueHasRoom(tx, runId);

    const [{ maxPos }] = await tx
      .select({ maxPos: sql<number>`COALESCE(MAX(${queueEntries.position}), 0)` })
      .from(queueEntries)
      .where(eq(queueEntries.runId, runId));

    const newPosition = (maxPos ?? 0) + 1;

    const [entry] = await tx
      .insert(queueEntries)
      .values({ runId, userId: userId ?? null, displayName, position: newPosition })
      .returning();

    return { entry, position: newPosition };
  });
}

export async function joinQueueAsHost(runId: string, hostId: string, displayName: string) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${runId}), 2)`);

    const [existing] = await tx
      .select({ id: queueEntries.id })
      .from(queueEntries)
      .where(
        and(
          eq(queueEntries.runId, runId),
          eq(queueEntries.userId, hostId),
          ne(queueEntries.status, "removed"),
        ),
      )
      .limit(1);
    if (existing) throw new AlreadyInQueueError();

    await assertQueueHasRoom(tx, runId);

    const [{ maxPos }] = await tx
      .select({ maxPos: sql<number>`COALESCE(MAX(${queueEntries.position}), 0)` })
      .from(queueEntries)
      .where(eq(queueEntries.runId, runId));

    const newPosition = (maxPos ?? 0) + 1;

    const [entry] = await tx
      .insert(queueEntries)
      .values({ runId, userId: hostId, displayName, position: newPosition })
      .returning();

    return { entry, position: newPosition };
  });
}

// games_played is not a column — it is derived per request from the count of
// completed games each entry was rostered in (see below). Callers/UI read it
// off this shape, not off the row.
export type QueueEntryWithGames = QueueEntry & {
  gamesPlayed: number;
  courtNumber: number | null;
  courtColor: string | null;
  wins: number;
  losses: number;
  lastResult: "win" | "loss" | null;
  avatarUrl: string | null;
  isHost: boolean;
};

export async function getQueueForRun(
  runId: string,
): Promise<{ onCourt: QueueEntryWithGames[]; waiting: QueueEntryWithGames[] }> {
  const [allEntries, rostered] = await Promise.all([
    db
      .select({ entry: queueEntries, avatarUrl: users.avatarUrl, isHost: isHostEntry })
      .from(queueEntries)
      .innerJoin(runs, eq(runs.id, queueEntries.runId))
      .leftJoin(users, eq(users.id, queueEntries.userId))
      .where(and(eq(queueEntries.runId, runId), ne(queueEntries.status, "removed")))
      .orderBy(asc(queueEntries.position)),
    db
      .select({
        queueEntryId: gamePlayers.queueEntryId,
        courtNumber: courts.number,
        courtColor: courts.color,
      })
      .from(gamePlayers)
      .innerJoin(games, eq(games.id, gamePlayers.gameId))
      .leftJoin(courts, eq(courts.id, games.courtId))
      .where(and(eq(games.runId, runId), inArray(games.status, ["pending", "active"]))),
  ]);

  const courtByEntryId = new Map<string, { number: number | null; color: string | null }>();
  for (const row of rostered) {
    if (!courtByEntryId.has(row.queueEntryId)) {
      courtByEntryId.set(row.queueEntryId, {
        number: row.courtNumber ?? null,
        color: row.courtColor ?? null,
      });
    }
  }

  // Compute games played from completed games — the single source of truth for
  // this number (there is no stored counter).
  const entryIds = allEntries.map((e) => e.entry.id);
  const resultsMap = new Map<
    string,
    { played: number; wins: number; losses: number; lastResult: "win" | "loss" | null }
  >();
  if (entryIds.length > 0) {
    const completed = await db
      .select({
        queueEntryId: gamePlayers.queueEntryId,
        gameId: games.id,
        team: gamePlayers.team,
        winner: games.winner,
      })
      .from(gamePlayers)
      .innerJoin(games, eq(games.id, gamePlayers.gameId))
      .where(
        and(
          inArray(gamePlayers.queueEntryId, entryIds),
          eq(games.status, "completed"),
        ),
      )
      .orderBy(sql`COALESCE(${games.endedAt}, ${games.createdAt})`, asc(games.gameNumber));

    for (const row of completed) {
      const stats = resultsMap.get(row.queueEntryId) ?? { played: 0, wins: 0, losses: 0, lastResult: null };
      stats.played += 1;
      if (row.winner !== null) {
        if (row.winner === row.team) stats.wins += 1;
        else stats.losses += 1;
      }
      resultsMap.set(row.queueEntryId, stats);
    }

    const latestGameId = completed.at(-1)?.gameId;
    for (const row of completed) {
      if (row.gameId !== latestGameId || row.winner === null) continue;
      const stats = resultsMap.get(row.queueEntryId);
      if (stats) stats.lastResult = row.winner === row.team ? "win" : "loss";
    }
  }

  const entries: QueueEntryWithGames[] = allEntries.map(({ entry, avatarUrl, isHost }) => ({
    ...entry,
    gamesPlayed: resultsMap.get(entry.id)?.played ?? 0,
    wins: resultsMap.get(entry.id)?.wins ?? 0,
    losses: resultsMap.get(entry.id)?.losses ?? 0,
    lastResult: resultsMap.get(entry.id)?.lastResult ?? null,
    courtNumber: courtByEntryId.get(entry.id)?.number ?? null,
    courtColor: courtByEntryId.get(entry.id)?.color ?? null,
    avatarUrl,
    isHost,
  }));

  const onCourt = entries.filter((e) => courtByEntryId.has(e.id));
  const waiting = entries.filter((e) => !courtByEntryId.has(e.id));

  return { onCourt, waiting };
}

export async function updateQueueEntryStatus(
  runId: string,
  entryId: string,
  status: "waiting" | "marked_out" | "removed",
): Promise<QueueEntry | null> {
  const [entry] = await db
    .update(queueEntries)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(queueEntries.id, entryId), eq(queueEntries.runId, runId)))
    .returning();
  return entry ?? null;
}

export async function updateQueueEntryPaid(
  runId: string,
  entryId: string,
  paid: boolean,
): Promise<QueueEntry | null> {
  const [entry] = await db
    .update(queueEntries)
    .set({ paid, updatedAt: new Date() })
    .where(and(eq(queueEntries.id, entryId), eq(queueEntries.runId, runId)))
    .returning();
  return entry ?? null;
}

// Rewrites positions only among the waiting section, reusing its existing
// position values so on-court entries and gaps stay untouched. Host action only —
// the rotation trigger is the sole other writer of position.
export async function reorderQueue(runId: string, orderedEntryIds: string[]): Promise<string[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${runId}), 2)`);

    const [entries, rostered] = await Promise.all([
      tx
        .select({ id: queueEntries.id, position: queueEntries.position })
        .from(queueEntries)
        .where(and(eq(queueEntries.runId, runId), ne(queueEntries.status, "removed")))
        .orderBy(asc(queueEntries.position)),
      tx
        .select({ queueEntryId: gamePlayers.queueEntryId })
        .from(gamePlayers)
        .innerJoin(games, eq(games.id, gamePlayers.gameId))
        .where(and(eq(games.runId, runId), inArray(games.status, ["pending", "active"]))),
    ]);

    const onCourtIds = new Set(rostered.map((r) => r.queueEntryId));
    const waiting = entries.filter((e) => !onCourtIds.has(e.id));
    const waitingIds = new Set(waiting.map((e) => e.id));
    if (
      waiting.length !== orderedEntryIds.length ||
      !orderedEntryIds.every((id) => waitingIds.has(id))
    ) {
      throw new QueueOrderStaleError();
    }

    const positions = waiting.map((e) => e.position);
    const now = new Date();
    for (const [index, id] of orderedEntryIds.entries()) {
      await tx
        .update(queueEntries)
        .set({ position: positions[index], updatedAt: now })
        .where(and(eq(queueEntries.id, id), eq(queueEntries.runId, runId)));
    }

    return orderedEntryIds;
  });
}
