import { randomUUID } from "node:crypto";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { courts, gamePlayers, games, queueEntries, runs, scoreEvents } from "@/db/schema";
import type { Court, Game, QueueEntry, Run } from "@/types/db";

export type TestUser = { id: string; email: string; displayName: string };

// Inserting into auth.users fires handle_new_user, which creates the public.users row.
export async function createUser(name = "host"): Promise<TestUser> {
  const id = randomUUID();
  const email = `${name}-${id.slice(0, 8)}@example.test`;
  await db.execute(sql`
    INSERT INTO auth.users (id, email, raw_user_meta_data)
    VALUES (${id}, ${email}, ${JSON.stringify({ displayName: name })}::jsonb)`);
  return { id, email, displayName: name };
}

let sessionCounter = 0;

function nextSessionCode(): string {
  sessionCounter += 1;
  return `T${String(sessionCounter).padStart(2, "0")}-${randomUUID().slice(0, 3).toUpperCase()}`;
}

export type RunOverrides = Partial<
  Pick<Run, "runMode" | "rotationStyle" | "scoreGoal" | "winByTwo" | "status" | "name">
> & { courtCount?: number };

export async function createRunRow(
  hostId: string,
  overrides: RunOverrides = {},
): Promise<{ run: Run; courts: Court[] }> {
  const { courtCount = 1, ...runOverrides } = overrides;
  const [run] = await db
    .insert(runs)
    .values({
      hostId,
      name: "Test run",
      sessionCode: nextSessionCode(),
      courtCount,
      runMode: "score_and_queue",
      rotationStyle: "rotate_all",
      ...runOverrides,
    })
    .returning();
  const courtRows = await db
    .insert(courts)
    .values(Array.from({ length: courtCount }, (_, i) => ({ runId: run.id, number: i + 1 })))
    .returning();
  return { run, courts: courtRows.sort((a, b) => a.number - b.number) };
}

export type EntryOptions = { status?: QueueEntry["status"]; userId?: string | null };

// Inserts entries below the current bottom, one position apart, in the order given.
export async function addEntries(
  runId: string,
  names: string[],
  options: EntryOptions = {},
): Promise<QueueEntry[]> {
  const [{ maxPos }] = await db
    .select({ maxPos: sql<number>`COALESCE(MAX(${queueEntries.position}), 0)`.mapWith(Number) })
    .from(queueEntries)
    .where(eq(queueEntries.runId, runId));
  return db
    .insert(queueEntries)
    .values(
      names.map((displayName, i) => ({
        runId,
        displayName,
        position: maxPos + i + 1,
        status: options.status ?? "waiting",
        userId: options.userId ?? null,
      })),
    )
    .returning();
}

export async function startGame(
  run: Pick<Run, "id" | "scoreGoal">,
  court: Pick<Court, "id">,
  sideA: Pick<QueueEntry, "id">[],
  sideB: Pick<QueueEntry, "id">[],
): Promise<Game> {
  const [{ maxNum }] = await db
    .select({ maxNum: sql<number>`COALESCE(MAX(${games.gameNumber}), 0)`.mapWith(Number) })
    .from(games)
    .where(eq(games.runId, run.id));
  const [game] = await db
    .insert(games)
    .values({
      runId: run.id,
      courtId: court.id,
      gameNumber: maxNum + 1,
      status: "active",
      scoreGoal: run.scoreGoal,
      startedAt: new Date(),
    })
    .returning();
  const roster = [
    ...sideA.map((e) => ({ gameId: game.id, queueEntryId: e.id, team: "team_a" as const })),
    ...sideB.map((e) => ({ gameId: game.id, queueEntryId: e.id, team: "team_b" as const })),
  ];
  if (roster.length > 0) await db.insert(gamePlayers).values(roster);
  return game;
}

// Fires trg_rotate_queue_on_game_complete the same way endGame/recordScore do.
export async function completeGame(
  gameId: string,
  winner: "team_a" | "team_b" | null,
): Promise<Game> {
  const [game] = await db
    .update(games)
    .set({ status: "completed", winner, endedAt: new Date() })
    .where(eq(games.id, gameId))
    .returning();
  return game;
}

// Backdated so the 100ms duplicate-tap guard in recordScore never sees these as recent.
export async function addPoints(
  gameId: string,
  team: "team_a" | "team_b",
  count: number,
  queueEntryId: string | null = null,
): Promise<void> {
  if (count === 0) return;
  const past = new Date(Date.now() - 60_000);
  await db
    .insert(scoreEvents)
    .values(Array.from({ length: count }, () => ({ gameId, team, queueEntryId, createdAt: past })));
}

export async function getGame(gameId: string): Promise<Game> {
  const [game] = await db.select().from(games).where(eq(games.id, gameId));
  return game;
}

export async function queueOrder(runId: string): Promise<string[]> {
  const rows = await db
    .select({ name: queueEntries.displayName })
    .from(queueEntries)
    .where(and(eq(queueEntries.runId, runId), ne(queueEntries.status, "removed")))
    .orderBy(asc(queueEntries.position));
  return rows.map((r) => r.name);
}

export async function positionOf(entryId: string): Promise<number> {
  const [row] = await db
    .select({ position: queueEntries.position })
    .from(queueEntries)
    .where(eq(queueEntries.id, entryId));
  return row.position;
}

export function pick<T extends { displayName: string }>(entries: T[], ...names: string[]): T[] {
  return names.map((name) => {
    const found = entries.find((e) => e.displayName === name);
    if (!found) throw new Error(`No entry named ${name}`);
    return found;
  });
}
