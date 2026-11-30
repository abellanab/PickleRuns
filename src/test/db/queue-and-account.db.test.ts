import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { deleteAccount } from "@/services/profile.service";
import {
  MAX_ACTIVE_QUEUE_ENTRIES,
  MAX_TOTAL_QUEUE_ENTRIES,
  QueueFullError,
  QueueOrderStaleError,
  joinQueue,
  joinQueueAsHost,
  AlreadyInQueueError,
  reorderQueue,
  updateQueueEntryStatus,
} from "@/services/queue.service";
import { adminSql, resetDatabase } from "./admin";
import {
  addEntries,
  addPoints,
  createRunRow,
  createUser,
  pick,
  positionOf,
  queueOrder,
  startGame,
} from "./factory";

beforeEach(resetDatabase);

describe("joinQueue", () => {
  it("appends each joiner below the current bottom", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    await addEntries(run.id, ["p1", "p2"]);

    const { entry, position } = await joinQueue(run.id, "late");

    expect(position).toBe(3);
    expect(entry).toMatchObject({ displayName: "late", status: "waiting", userId: null, position: 3 });
    expect(await queueOrder(run.id)).toEqual(["p1", "p2", "late"]);
  });

  it("starts at position 1 for an empty run and links a signed-in player", async () => {
    const host = await createUser();
    const player = await createUser("player");
    const { run } = await createRunRow(host.id);

    const { entry } = await joinQueue(run.id, "Player", player.id);

    expect(entry).toMatchObject({ position: 1, userId: player.id });
  });

  it("appends below the highest position even when removed entries leave gaps", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    const entries = await addEntries(run.id, ["p1", "p2", "p3"]);
    await updateQueueEntryStatus(run.id, entries[2].id, "removed");

    const { position } = await joinQueue(run.id, "late");

    expect(position).toBe(4);
  });

  it("assigns distinct positions to concurrent joins", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);

    const results = await Promise.all(["a", "b", "c", "d", "e"].map((name) => joinQueue(run.id, name)));

    expect(results.map((r) => r.position).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("refuses to add the host twice, but not after they were removed", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    const { entry } = await joinQueueAsHost(run.id, host.id, "Host");

    await expect(joinQueueAsHost(run.id, host.id, "Host")).rejects.toBeInstanceOf(AlreadyInQueueError);

    await updateQueueEntryStatus(run.id, entry.id, "removed");
    await expect(joinQueueAsHost(run.id, host.id, "Host")).resolves.toMatchObject({ position: 2 });
  });

  it("stops accepting players at the active limit", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    await addEntries(run.id, Array.from({ length: MAX_ACTIVE_QUEUE_ENTRIES }, (_, i) => `p${i}`));

    const error = await joinQueue(run.id, "one too many").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(QueueFullError);
    expect((error as QueueFullError).message).toMatch(/run is full/);
  });

  it("counts removed entries toward the total limit but not the active limit", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    await addEntries(run.id, Array.from({ length: MAX_TOTAL_QUEUE_ENTRIES - 11 }, (_, i) => `gone${i}`), {
      status: "removed",
    });
    await addEntries(run.id, Array.from({ length: 10 }, (_, i) => `p${i}`));

    await expect(joinQueue(run.id, "last seat")).resolves.toMatchObject({ position: MAX_TOTAL_QUEUE_ENTRIES });

    const error = await joinQueue(run.id, "over the total").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(QueueFullError);
    expect((error as QueueFullError).message).toMatch(/player limit/);
  });
});

describe("reorderQueue", () => {
  async function setupWithGame() {
    const host = await createUser();
    const { run, courts } = await createRunRow(host.id);
    const entries = await addEntries(run.id, ["on1", "on2", "w1", "w2", "w3", "w4"]);
    await startGame(run, courts[0], pick(entries, "on1"), pick(entries, "on2"));
    return { run, entries };
  }

  it("rewrites the order of waiting players and leaves on-court players untouched", async () => {
    const { run, entries } = await setupWithGame();
    const [w1, w2, w3, w4] = pick(entries, "w1", "w2", "w3", "w4");
    const onCourtBefore = await Promise.all(pick(entries, "on1", "on2").map((e) => positionOf(e.id)));

    await reorderQueue(run.id, [w3.id, w1.id, w4.id, w2.id]);

    expect(await queueOrder(run.id)).toEqual(["on1", "on2", "w3", "w1", "w4", "w2"]);
    expect(await Promise.all(pick(entries, "on1", "on2").map((e) => positionOf(e.id)))).toEqual(onCourtBefore);
  });

  it("reuses the existing waiting positions, gaps included", async () => {
    const { run, entries } = await setupWithGame();
    const [w1, w2, w3, w4] = pick(entries, "w1", "w2", "w3", "w4");
    await updateQueueEntryStatus(run.id, w3.id, "removed");
    const positionsBefore = await Promise.all([w1, w2, w4].map((e) => positionOf(e.id)));

    await reorderQueue(run.id, [w4.id, w2.id, w1.id]);

    expect(await Promise.all([w4, w2, w1].map((e) => positionOf(e.id)))).toEqual(positionsBefore);
  });

  it("rejects a list that is missing a waiting player", async () => {
    const { run, entries } = await setupWithGame();
    const [w1, w2, w3] = pick(entries, "w1", "w2", "w3");

    await expect(reorderQueue(run.id, [w1.id, w2.id, w3.id])).rejects.toBeInstanceOf(QueueOrderStaleError);
  });

  it("rejects a list that includes a player who is on court", async () => {
    const { run, entries } = await setupWithGame();
    const [on1, w1, w2, w3] = pick(entries, "on1", "w1", "w2", "w3");

    await expect(reorderQueue(run.id, [on1.id, w1.id, w2.id, w3.id])).rejects.toBeInstanceOf(
      QueueOrderStaleError,
    );
  });

  it("rejects entries from another run", async () => {
    const { run, entries } = await setupWithGame();
    const other = await createRunRow((await createUser("other")).id);
    const [stranger] = await addEntries(other.run.id, ["stranger"]);
    const [w1, w2, w3] = pick(entries, "w1", "w2", "w3");

    await expect(reorderQueue(run.id, [w1.id, w2.id, w3.id, stranger.id])).rejects.toBeInstanceOf(
      QueueOrderStaleError,
    );
    expect(await queueOrder(run.id)).toEqual(["on1", "on2", "w1", "w2", "w3", "w4"]);
  });
});

describe("deleteAccount", () => {
  type Counts = Record<string, number>;

  async function counts(): Promise<Counts> {
    const sqlClient = adminSql();
    const tables = [
      "auth.users",
      "public.users",
      "public.host_requests",
      "public.invites",
      "public.runs",
      "public.courts",
      "public.queue_entries",
      "public.games",
      "public.game_players",
      "public.score_events",
    ];
    const result: Counts = {};
    for (const table of tables) {
      const [row] = await sqlClient.unsafe(`SELECT count(*)::int AS n FROM ${table}`);
      result[table] = row.n;
    }
    return result;
  }

  async function hostRun(hostId: string, names: string[], status: "completed" | "lobby") {
    const { run, courts } = await createRunRow(hostId, { status });
    const entries = await addEntries(run.id, names);
    const game = await startGame(run, courts[0], pick(entries, names[0]), pick(entries, names[1]));
    await addPoints(game.id, "team_a", 2, entries[0].id);
    return { run, entries, game };
  }

  it("erases the account, everything it hosted and its invite, and keeps other hosts' data", async () => {
    const departing = await createUser("departing");
    const otherHost = await createUser("otherhost");
    const player = await createUser("player");
    const raw = adminSql();

    await hostRun(departing.id, ["d1", "d2"], "completed");
    const open = await hostRun(departing.id, ["o1", "o2"], "lobby");
    await addEntries(open.run.id, ["guest-of-departing"], { userId: player.id });

    const theirs = await hostRun(otherHost.id, ["t1", "t2"], "lobby");
    const [departingInTheirRun] = await addEntries(theirs.run.id, ["Departing"], { userId: departing.id });
    const [playerInTheirRun] = await addEntries(theirs.run.id, ["Player"], { userId: player.id });
    await addPoints(theirs.game.id, "team_b", 1, departingInTheirRun.id);

    await raw`INSERT INTO public.host_requests (user_id, display_name) VALUES (${departing.id}, 'Departing')`;
    await raw`INSERT INTO public.invites (email, token) VALUES (${departing.email.toUpperCase()}, 'tok-departing'), ('someone@example.test', 'tok-other')`;

    const before = await counts();
    await deleteAccount(departing.id);
    const after = await counts();

    expect(after["auth.users"]).toBe(before["auth.users"] - 1);
    expect(after["public.users"]).toBe(before["public.users"] - 1);
    expect(after["public.host_requests"]).toBe(0);
    expect(after["public.invites"]).toBe(1);
    expect(after["public.runs"]).toBe(1);
    expect(after["public.courts"]).toBe(1);
    expect(after["public.games"]).toBe(1);
    expect(after["public.game_players"]).toBe(2);
    expect(after["public.score_events"]).toBe(3);
    expect(await db.execute(sql`SELECT 1 FROM auth.users WHERE id = ${departing.id}`)).toHaveLength(0);

    const survivors = await raw`SELECT id, display_name, user_id FROM public.queue_entries ORDER BY position`;
    expect(survivors.map((s) => s.display_name)).toEqual(["t1", "t2", "Departing", "Player"]);
    expect(survivors.find((s) => s.id === departingInTheirRun.id)?.user_id).toBeNull();
    expect(survivors.find((s) => s.id === playerInTheirRun.id)?.user_id).toBe(player.id);
    expect(after["public.queue_entries"]).toBe(4);
  });

  it("does nothing to other hosts when the account hosted nothing", async () => {
    const lurker = await createUser("lurker");
    const otherHost = await createUser("otherhost");
    await hostRun(otherHost.id, ["t1", "t2"], "lobby");
    const before = await counts();

    await deleteAccount(lurker.id);

    const after = await counts();
    expect(after).toEqual({ ...before, "auth.users": before["auth.users"] - 1, "public.users": before["public.users"] - 1 });
  });
});
