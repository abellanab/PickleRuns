import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { games, queueEntries, runs } from "@/db/schema";
import { createCourt, deleteCourt, getFillProposal } from "@/services/court.service";
import { createGame, endGame, recordScore, undoLastScore } from "@/services/game.service";
import { deleteAccount } from "@/services/profile.service";
import {
  joinQueue,
  joinQueueAsHost,
  reorderQueue,
  updateQueueEntryPaid,
  updateQueueEntryStatus,
} from "@/services/queue.service";
import { RunCompletedError, closeRun, getRunStats } from "@/services/run.service";
import { pgErrorOf, resetDatabase } from "./admin";
import { addEntries, addPoints, completeGame, createRunRow, createUser, getGame, pick, startGame } from "./factory";

beforeEach(resetDatabase);

const NAMES = ["a1", "a2", "b1", "b2", "c1", "c2", "d1", "d2", "w1", "w2"];

async function setup(overrides: Parameters<typeof createRunRow>[1] = {}) {
  const host = await createUser();
  const { run, courts } = await createRunRow(host.id, { courtCount: 3, status: "active", ...overrides });
  const entries = await addEntries(run.id, NAMES);
  return { host, run, courts, entries };
}

describe("closeRun", () => {
  it("ends open games with the leader as winner, and level games with none", async () => {
    const { run, courts, entries } = await setup();
    const led = await startGame(run, courts[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));
    const level = await startGame(run, courts[1], pick(entries, "c1", "c2"), pick(entries, "d1", "d2"));
    await addPoints(led.id, "team_b", 4);
    await addPoints(level.id, "team_a", 2);
    await addPoints(level.id, "team_b", 2);

    const closed = await closeRun(run.id);

    expect(closed.status).toBe("completed");
    const ledAfter = await getGame(led.id);
    expect(ledAfter).toMatchObject({ status: "completed", winner: "team_b", scoreB: 4 });
    expect(ledAfter.endedAt).not.toBeNull();
    expect(await getGame(level.id)).toMatchObject({ status: "completed", winner: null });
    expect((await getRunStats(run.id, run.createdAt)).gameCount).toBe(2);
  });

  it("records no winner in queue_only runs", async () => {
    const { run, courts, entries } = await setup({ runMode: "queue_only" });
    const game = await startGame(run, courts[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));

    await closeRun(run.id);

    expect(await getGame(game.id)).toMatchObject({ status: "completed", winner: null });
  });

  it("can be repeated without touching finished games", async () => {
    const { run, courts, entries } = await setup();
    const game = await startGame(run, courts[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));
    const ended = await completeGame(game.id, "team_a");

    await closeRun(run.id);
    await expect(closeRun(run.id)).resolves.toMatchObject({ status: "completed" });

    expect(await getGame(game.id)).toMatchObject({ winner: "team_a", endedAt: ended.endedAt });
  });

  it("then refuses every change except marking players paid", async () => {
    const { host, run, courts, entries } = await setup();
    const game = await startGame(run, courts[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));
    await addPoints(game.id, "team_a", 3);
    await closeRun(run.id);
    const [a1, , b1] = entries;

    const refused: Record<string, () => Promise<unknown>> = {
      score: () => recordScore(game.id, run.id, { queueEntryId: a1.id }, randomUUID()),
      undo: () => undoLastScore(game.id, run.id),
      endMatch: () => endGame(game.id, run.id, "team_b"),
      startMatch: () => createGame(run.id, courts[1].id, [a1.id], [b1.id]),
      addCourt: () => createCourt(run.id),
      removeCourt: () => deleteCourt(run.id, courts[2].id),
      join: () => joinQueue(run.id, "late"),
      joinAsHost: () => joinQueueAsHost(run.id, host.id, "Host"),
      markOut: () => updateQueueEntryStatus(run.id, a1.id, "marked_out"),
      reorder: () => reorderQueue(run.id, entries.map((e) => e.id).reverse()),
    };
    for (const [name, attempt] of Object.entries(refused)) {
      await expect(attempt(), name).rejects.toBeInstanceOf(RunCompletedError);
    }

    expect(await getGame(game.id)).toMatchObject({ scoreA: 3, winner: "team_a" });
    await expect(updateQueueEntryPaid(run.id, a1.id, true)).resolves.toMatchObject({ paid: true });
  });
});

describe("ending a run while it is in use", () => {
  async function expectNoOpenGames(runId: string) {
    const open = await db
      .select({ id: games.id })
      .from(games)
      .where(and(eq(games.runId, runId), inArray(games.status, ["pending", "active"])));
    expect(open).toEqual([]);
  }

  // Each round races the end of the run against every other write that takes the same locks. A wrong
  // lock order shows up as a Postgres deadlock (40P01), which is neither success nor a refusal.
  it("never deadlocks and never leaves an open game", async () => {
    const outcomes = { done: 0, refused: 0 };
    for (let round = 0; round < 12; round++) {
      const { run, courts, entries } = await setup();
      const one = await startGame(run, courts[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));
      const two = await startGame(run, courts[1], pick(entries, "c1", "c2"), pick(entries, "d1", "d2"));
      await addPoints(one.id, "team_a", 10);
      const [a1] = pick(entries, "a1");
      const [w1, w2] = pick(entries, "w1", "w2");

      const actions: (() => Promise<unknown>)[] = [
        () => recordScore(one.id, run.id, { queueEntryId: a1.id }, randomUUID()),
        () => endGame(two.id, run.id, "team_a"),
        () => createGame(run.id, courts[2].id, [w1.id], [w2.id]),
        () => undoLastScore(one.id, run.id),
        () => joinQueue(run.id, "late"),
        () => createCourt(run.id),
      ];
      actions.splice(round % actions.length, 0, () => closeRun(run.id));

      const results = await Promise.allSettled(actions.map((action) => action()));
      for (const result of results) {
        if (result.status === "fulfilled") {
          outcomes.done += 1;
          continue;
        }
        expect(pgErrorOf(result.reason).code, String(result.reason)).toBeUndefined();
        outcomes.refused += 1;
      }
      const [after] = await db.select().from(runs).where(eq(runs.id, run.id));
      expect(after.status).toBe("completed");
      await expectNoOpenGames(run.id);
    }
    expect(outcomes.done).toBeGreaterThan(12);
    expect(outcomes.refused).toBeGreaterThan(0);
  });

  it("does not deadlock with an account being deleted", async () => {
    for (let round = 0; round < 6; round++) {
      const { host, run, courts, entries } = await setup();
      const game = await startGame(run, courts[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));
      await addPoints(game.id, "team_a", 10);
      const [a1] = pick(entries, "a1");

      const results = await Promise.allSettled([
        recordScore(game.id, run.id, { queueEntryId: a1.id }, randomUUID()),
        deleteAccount(host.id),
        endGame(game.id, run.id, "team_a"),
      ]);

      expect(results[1].status).toBe("fulfilled");
      for (const result of results) {
        if (result.status === "rejected") {
          expect(pgErrorOf(result.reason).code, String(result.reason)).toBeUndefined();
        }
      }
      expect(await db.select().from(runs).where(eq(runs.id, run.id))).toEqual([]);
    }
  });
});

describe("getFillProposal", () => {
  it("does not leave a court short because later courts hold back their winners", async () => {
    const { run, courts, entries } = await setup({ rotationStyle: "winner_stays", courtCount: 2 });
    await db.update(queueEntries).set({ status: "removed" }).where(inArray(queueEntries.displayName, ["w1", "w2", "d1", "d2", "c2"]));
    const first = await startGame(run, courts[0], pick(entries, "a1", "a2"), []);
    await completeGame(first.id, "team_b");
    const second = await startGame(run, courts[1], pick(entries, "b1", "b2"), pick(entries, "c1"));
    await completeGame(second.id, "team_a");

    const proposal = await getFillProposal(run.id, courts[0].id);

    expect(proposal.needed).toBe(0);
    const waiting = await db
      .select({ id: queueEntries.id })
      .from(queueEntries)
      .where(eq(queueEntries.status, "waiting"))
      .orderBy(asc(queueEntries.position));
    expect(waiting).toHaveLength(5);
  });
});
