import { beforeEach, describe, expect, it } from "vitest";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { courts, games, queueEntries, runs } from "@/db/schema";
import { undoLastScore } from "@/services/game.service";
import { reorderQueue } from "@/services/queue.service";
import { adminSql, clearRealtimeCalls, notices, realtimeCalls, resetDatabase } from "./admin";
import {
  addEntries,
  addPoints,
  completeGame,
  createRunRow,
  createUser,
  pick,
  queueOrder,
  startGame,
} from "./factory";

beforeEach(resetDatabase);

async function newRun(overrides: Parameters<typeof createRunRow>[1] = {}) {
  const host = await createUser();
  const created = await createRunRow(host.id, overrides);
  await clearRealtimeCalls();
  return { host, ...created };
}

function changed(table: string, id: string | null, runId: string, extra: Record<string, unknown> = {}) {
  return {
    topic: `run:${runId}`,
    event: "changed",
    payload: { table, ...(id === null ? {} : { id }), ...extra },
    private: false,
  };
}

describe("runs", () => {
  it("broadcasts an insert on the run's own topic", async () => {
    const host = await createUser();
    await clearRealtimeCalls();

    const { run } = await createRunRow(host.id, { courtCount: 1 });

    const calls = await realtimeCalls();
    expect(calls).toContainEqual(changed("runs", run.id, run.id));
  });

  it("broadcasts an update, and nothing for an update that changes no column", async () => {
    const { run } = await newRun();

    await db.update(runs).set({ name: run.name }).where(eq(runs.id, run.id));
    expect(await realtimeCalls()).toEqual([]);

    await db.update(runs).set({ name: "Renamed" }).where(eq(runs.id, run.id));
    expect(await realtimeCalls()).toEqual([changed("runs", run.id, run.id)]);
  });

  it("broadcasts a delete", async () => {
    const { run, courts: courtRows } = await newRun();
    await db.delete(courts).where(eq(courts.id, courtRows[0].id));
    await clearRealtimeCalls();

    await db.delete(runs).where(eq(runs.id, run.id));

    expect(await realtimeCalls()).toEqual([changed("runs", run.id, run.id)]);
  });
});

describe("courts", () => {
  it("broadcasts insert, update and delete once each, on the run topic", async () => {
    const { run } = await newRun();

    const [court] = await db.insert(courts).values({ runId: run.id, number: 2 }).returning();
    await db.update(courts).set({ name: "Center" }).where(eq(courts.id, court.id));
    await db.delete(courts).where(eq(courts.id, court.id));

    const expected = changed("courts", court.id, run.id);
    expect(await realtimeCalls()).toEqual([expected, expected, expected]);
  });
});

describe("queue_entries", () => {
  it("broadcasts insert, update and delete once each, on the run topic", async () => {
    const { run } = await newRun();

    const [entry] = await addEntries(run.id, ["p1"]);
    await db.update(queueEntries).set({ paid: true }).where(eq(queueEntries.id, entry.id));
    await db.delete(queueEntries).where(eq(queueEntries.id, entry.id));

    const expected = changed("queue_entries", entry.id, run.id);
    expect(await realtimeCalls()).toEqual([expected, expected, expected]);
  });

  it("sends one message, without an id, for each statement that touches several rows", async () => {
    const { run } = await newRun();
    const expected = changed("queue_entries", null, run.id);

    await addEntries(run.id, ["p1", "p2", "p3"]);
    expect(await realtimeCalls()).toEqual([expected]);

    await db.update(queueEntries).set({ paid: true }).where(eq(queueEntries.runId, run.id));
    await db.delete(queueEntries).where(eq(queueEntries.runId, run.id));
    expect(await realtimeCalls()).toEqual([expected, expected, expected]);
  });

  it("names the row when an update over several rows changes only one", async () => {
    const { run } = await newRun();
    const [first] = await addEntries(run.id, ["p1", "p2", "p3"]);
    await db.update(queueEntries).set({ paid: true }).where(ne(queueEntries.id, first.id));
    await clearRealtimeCalls();

    await db.update(queueEntries).set({ paid: true }).where(eq(queueEntries.runId, run.id));

    expect(await realtimeCalls()).toEqual([changed("queue_entries", first.id, run.id)]);
  });

  it("sends one message per run when a statement spans runs", async () => {
    const first = await newRun();
    const second = await newRun();
    await addEntries(first.run.id, ["p1", "p2"]);
    const [only] = await addEntries(second.run.id, ["q1"]);
    await clearRealtimeCalls();

    await db.update(queueEntries).set({ paid: true });

    const calls = await realtimeCalls();
    expect(calls).toHaveLength(2);
    expect(calls).toContainEqual(changed("queue_entries", null, first.run.id));
    expect(calls).toContainEqual(changed("queue_entries", only.id, second.run.id));
  });

  it("sends nothing for a statement that matches no row", async () => {
    const { run } = await newRun();

    await db.update(queueEntries).set({ paid: true }).where(eq(queueEntries.runId, run.id));
    await db.delete(queueEntries).where(eq(queueEntries.runId, run.id));

    expect(await realtimeCalls()).toEqual([]);
  });

  it("sends one message for a drag that moves the whole queue", async () => {
    const { run } = await newRun();
    const entries = await addEntries(run.id, Array.from({ length: 20 }, (_, i) => `p${i}`));
    await clearRealtimeCalls();

    await reorderQueue(run.id, entries.map((e) => e.id).reverse());

    expect(await realtimeCalls()).toEqual([changed("queue_entries", null, run.id)]);
    expect(await queueOrder(run.id)).toEqual(entries.map((e) => e.displayName).reverse());
  });

  it("sends nothing for a no-op update", async () => {
    const { run } = await newRun();
    const [entry] = await addEntries(run.id, ["p1"]);
    await clearRealtimeCalls();

    await db.update(queueEntries).set({ paid: entry.paid }).where(eq(queueEntries.id, entry.id));

    expect(await realtimeCalls()).toEqual([]);
  });
});

describe("games", () => {
  it("broadcasts insert, update and delete once each, on the run topic", async () => {
    const { run, courts: courtRows } = await newRun({ runMode: "score_only" });

    const game = await startGame(run, courtRows[0], [], []);
    await db.update(games).set({ scoreGoal: 15 }).where(eq(games.id, game.id));
    await db.delete(games).where(eq(games.id, game.id));

    const expected = changed("games", game.id, run.id);
    expect(await realtimeCalls()).toEqual([expected, expected, expected]);
  });

  it("sends nothing for a no-op update", async () => {
    const { run, courts: courtRows } = await newRun({ runMode: "score_only" });
    const game = await startGame(run, courtRows[0], [], []);
    await clearRealtimeCalls();

    await db.update(games).set({ status: game.status }).where(eq(games.id, game.id));

    expect(await realtimeCalls()).toEqual([]);
  });

  it("announces a score through the games row, since score_events has no trigger of its own", async () => {
    const { run, courts: courtRows } = await newRun({ runMode: "score_only" });
    const game = await startGame(run, courtRows[0], [], []);
    await clearRealtimeCalls();

    await addPoints(game.id, "team_a", 1);

    expect(await realtimeCalls()).toEqual([changed("games", game.id, run.id, { score: true })]);
  });

  it("flags an undo as score only, but not a change that also touches another column", async () => {
    const { run, courts: courtRows } = await newRun({ runMode: "score_only" });
    const game = await startGame(run, courtRows[0], [], []);
    await addPoints(game.id, "team_a", 1);
    await clearRealtimeCalls();

    await undoLastScore(game.id, run.id);
    await db.update(games).set({ scoreA: 5, status: "completed" }).where(eq(games.id, game.id));

    expect(await realtimeCalls()).toEqual([
      changed("games", game.id, run.id, { score: true }),
      changed("games", game.id, run.id),
    ]);
  });

  it("announces a finished game once, plus one message for the whole rotated queue of 52", async () => {
    const { run, courts: courtRows } = await newRun();
    const entries = await addEntries(run.id, [
      "a1", "a2", "b1", "b2",
      ...Array.from({ length: 48 }, (_, i) => `w${i}`),
    ]);
    const game = await startGame(run, courtRows[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));
    await clearRealtimeCalls();

    await completeGame(game.id, "team_a");

    const calls = await realtimeCalls();
    expect(calls).toHaveLength(2);
    expect(calls).toContainEqual(changed("games", game.id, run.id));
    expect(calls).toContainEqual(changed("queue_entries", null, run.id));
  });

  it("keeps each run on its own topic", async () => {
    const first = await newRun();
    const second = await newRun();

    await addEntries(second.run.id, ["p1"]);

    const calls = await realtimeCalls();
    expect(calls.map((c) => c.topic)).toEqual([`run:${second.run.id}`]);
    expect(first.run.id).not.toBe(second.run.id);
  });
});

describe("when Realtime is unavailable", () => {
  it("still commits the write and only logs a warning", async () => {
    const { run } = await newRun();
    const sql = adminSql();

    const [inserted] = await sql.begin(async (tx) => {
      await tx`SELECT set_config('test.realtime_send_fails', 'on', true)`;
      return tx<{ id: string }[]>`
        INSERT INTO public.queue_entries (run_id, display_name, position)
        VALUES (${run.id}, 'survivor', 1) RETURNING id`;
    });

    const stored = await db
      .select({ name: queueEntries.displayName })
      .from(queueEntries)
      .where(and(eq(queueEntries.id, inserted.id), eq(queueEntries.runId, run.id)));
    expect(stored).toEqual([{ name: "survivor" }]);
    expect(await realtimeCalls()).toEqual([]);
    expect(notices.some((n) => n.includes("broadcast_queue_change failed"))).toBe(true);
  });
});
