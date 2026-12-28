import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { scoreEvents } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  DuplicateScoreError,
  GameCompletedError,
  GameNotFoundError,
  PlayerNotInGameError,
  WinnerRequiredError,
  endGame,
  recordScore,
  undoLastScore,
} from "@/services/game.service";
import { resetDatabase } from "./admin";
import {
  addEntries,
  addPoints,
  createRunRow,
  createUser,
  getGame,
  pick,
  queueOrder,
  startGame,
} from "./factory";

beforeEach(resetDatabase);

async function setup(overrides: Parameters<typeof createRunRow>[1] = {}, withRoster = true) {
  const host = await createUser();
  const { run, courts } = await createRunRow(host.id, overrides);
  const entries = await addEntries(run.id, ["a1", "a2", "b1", "b2", "w1", "w2"]);
  const game = withRoster
    ? await startGame(run, courts[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"))
    : await startGame(run, courts[0], [], []);
  return { run, courts, entries, game };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("score sync trigger", () => {
  it("keeps score_a and score_b equal to the sum of live events per team", async () => {
    const { game } = await setup();

    await addPoints(game.id, "team_a", 3);
    await addPoints(game.id, "team_b", 2);

    const synced = await getGame(game.id);
    expect([synced.scoreA, synced.scoreB]).toEqual([3, 2]);
  });

  it("counts score_only events that have no queue entry", async () => {
    const { game } = await setup({ runMode: "score_only" }, false);

    await addPoints(game.id, "team_b", 4, null);

    const synced = await getGame(game.id);
    expect([synced.scoreA, synced.scoreB]).toEqual([0, 4]);
  });

  it("sums the points column, not the number of rows", async () => {
    const { game } = await setup();

    await db.insert(scoreEvents).values({ gameId: game.id, team: "team_a", points: 3 });

    expect((await getGame(game.id)).scoreA).toBe(3);
  });

  it("drops a point from the score when its event is voided, and restores it when un-voided", async () => {
    const { game } = await setup();
    await addPoints(game.id, "team_a", 2);
    const [event] = await db.select().from(scoreEvents).where(eq(scoreEvents.gameId, game.id)).limit(1);

    await db.update(scoreEvents).set({ voidedAt: new Date() }).where(eq(scoreEvents.id, event.id));
    expect((await getGame(game.id)).scoreA).toBe(1);

    await db.update(scoreEvents).set({ voidedAt: null }).where(eq(scoreEvents.id, event.id));
    expect((await getGame(game.id)).scoreA).toBe(2);
  });
});

describe("recordScore", () => {
  it("credits a tapped player to their own side", async () => {
    const { run, entries, game } = await setup();
    const [b1] = pick(entries, "b1");

    const { event, game: updated } = await recordScore(game.id, run.id, { queueEntryId: b1.id });

    expect(event).toMatchObject({ team: "team_b", queueEntryId: b1.id, points: 1 });
    expect([updated.scoreA, updated.scoreB]).toEqual([0, 1]);
  });

  it("credits a side directly in a score_only run, with no queue entry", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);

    const { event, game: updated } = await recordScore(game.id, run.id, { team: "team_a" });

    expect(event.queueEntryId).toBeNull();
    expect([updated.scoreA, updated.scoreB]).toEqual([1, 0]);
  });

  it("rejects a player who is not on this game's roster", async () => {
    const { run, entries, game } = await setup();
    const [w1] = pick(entries, "w1");

    await expect(recordScore(game.id, run.id, { queueEntryId: w1.id })).rejects.toBeInstanceOf(
      PlayerNotInGameError,
    );
  });

  it("rejects a game id that belongs to another run", async () => {
    const { game } = await setup();
    const other = await createRunRow((await createUser("other")).id);

    await expect(recordScore(game.id, other.run.id, { team: "team_a" })).rejects.toBeInstanceOf(
      GameNotFoundError,
    );
  });

  it("rejects an identical tap inside the 100ms window and accepts it afterwards", async () => {
    const { run, entries, game } = await setup();
    const [a1] = pick(entries, "a1");

    await recordScore(game.id, run.id, { queueEntryId: a1.id });
    await expect(recordScore(game.id, run.id, { queueEntryId: a1.id })).rejects.toBeInstanceOf(
      DuplicateScoreError,
    );

    await sleep(150);
    const { game: updated } = await recordScore(game.id, run.id, { queueEntryId: a1.id });
    expect(updated.scoreA).toBe(2);
  });

  it("does not treat taps by different players on the same side as duplicates", async () => {
    const { run, entries, game } = await setup();
    const [a1, a2] = pick(entries, "a1", "a2");

    await recordScore(game.id, run.id, { queueEntryId: a1.id });
    const { game: updated } = await recordScore(game.id, run.id, { queueEntryId: a2.id });

    expect(updated.scoreA).toBe(2);
  });

  it("completes the game at the goal with the leader as winner and rotates the queue", async () => {
    const { run, entries, game } = await setup();
    const [a1] = pick(entries, "a1");
    await addPoints(game.id, "team_a", 10);

    const { game: finished } = await recordScore(game.id, run.id, { queueEntryId: a1.id });

    expect(finished).toMatchObject({ status: "completed", winner: "team_a", scoreA: 11, scoreB: 0 });
    expect(finished.endedAt).not.toBeNull();
    expect(await queueOrder(run.id)).toEqual(["w1", "w2", "a1", "a2", "b1", "b2"]);
  });

  it("does not complete one point short of the goal", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);
    await addPoints(game.id, "team_a", 9);

    const { game: updated } = await recordScore(game.id, run.id, { team: "team_a" });

    expect(updated).toMatchObject({ status: "active", scoreA: 10 });
  });

  it("honours a 15 point goal copied onto the game", async () => {
    const { run, game } = await setup({ runMode: "score_only", scoreGoal: 15 }, false);
    await addPoints(game.id, "team_b", 14);

    const { game: finished } = await recordScore(game.id, run.id, { team: "team_b" });

    expect(finished).toMatchObject({ status: "completed", winner: "team_b", scoreB: 15 });
  });

  describe("win by two", () => {
    it("keeps playing at 11-10 and finishes once the lead reaches two", async () => {
      const { run, game } = await setup({ runMode: "score_only", winByTwo: true }, false);
      await addPoints(game.id, "team_b", 10);
      await addPoints(game.id, "team_a", 10);

      const atGoal = await recordScore(game.id, run.id, { team: "team_a" });
      expect(atGoal.game).toMatchObject({ status: "active", scoreA: 11, scoreB: 10 });

      await sleep(120);
      const finished = await recordScore(game.id, run.id, { team: "team_a" });
      expect(finished.game).toMatchObject({ status: "completed", winner: "team_a", scoreA: 12, scoreB: 10 });
    });
  });

  it("refuses scores once the game is completed", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);
    await endGame(game.id, run.id);

    await expect(recordScore(game.id, run.id, { team: "team_a" })).rejects.toBeInstanceOf(GameCompletedError);
  });
});

describe("recordScore with an event id", () => {
  it("counts a tap that is sent twice once, and returns the same point", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);
    const eventId = randomUUID();

    const first = await recordScore(game.id, run.id, { team: "team_a" }, eventId);
    const again = await recordScore(game.id, run.id, { team: "team_a" }, eventId);

    expect(again.event.id).toBe(first.event.id);
    expect(again.game.scoreA).toBe(1);
    expect((await getGame(game.id)).scoreA).toBe(1);
  });

  it("counts quick taps with different ids, however close together they arrive", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);

    await Promise.all(
      Array.from({ length: 6 }, () => recordScore(game.id, run.id, { team: "team_a" }, randomUUID())),
    );

    expect((await getGame(game.id)).scoreA).toBe(6);
  });

  it("answers a resend of the winning point instead of refusing it", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);
    await addPoints(game.id, "team_a", 10);
    const eventId = randomUUID();
    await recordScore(game.id, run.id, { team: "team_a" }, eventId);

    const again = await recordScore(game.id, run.id, { team: "team_a" }, eventId);

    expect(again.game).toMatchObject({ status: "completed", winner: "team_a", scoreA: 11 });
  });

  it("refuses an id that was used in another game", async () => {
    const { run, courts, game } = await setup({ runMode: "score_only", courtCount: 2 }, false);
    const other = await startGame(run, courts[1], [], []);
    const eventId = randomUUID();
    await recordScore(other.id, run.id, { team: "team_a" }, eventId);

    await expect(recordScore(game.id, run.id, { team: "team_a" }, eventId)).rejects.toBeInstanceOf(
      DuplicateScoreError,
    );
  });
});

describe("undoLastScore", () => {
  it("voids the most recent live event and updates the score", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);
    await addPoints(game.id, "team_a", 2);
    await recordScore(game.id, run.id, { team: "team_b" });

    const undone = await undoLastScore(game.id, run.id);

    expect(undone?.event.team).toBe("team_b");
    expect(undone?.event.voidedAt).not.toBeNull();
    expect([undone?.game.scoreA, undone?.game.scoreB]).toEqual([2, 0]);
  });

  it("returns null when there is nothing to undo", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);

    expect(await undoLastScore(game.id, run.id)).toBeNull();
  });

  it("refuses to undo after the game is completed", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);
    await endGame(game.id, run.id);

    await expect(undoLastScore(game.id, run.id)).rejects.toBeInstanceOf(GameCompletedError);
  });
});

describe("endGame", () => {
  it("derives the winner from the score", async () => {
    const { run, game } = await setup();
    await addPoints(game.id, "team_b", 5);
    await addPoints(game.id, "team_a", 3);

    const ended = await endGame(game.id, run.id);

    expect(ended).toMatchObject({ status: "completed", winner: "team_b" });
  });

  it("lets an explicit winner override the score", async () => {
    const { run, game } = await setup();
    await addPoints(game.id, "team_b", 5);

    const ended = await endGame(game.id, run.id, "team_a");

    expect(ended.winner).toBe("team_a");
  });

  it("requires a winner in queue_only runs, which have no points", async () => {
    const { run, game } = await setup({ runMode: "queue_only" });

    await expect(endGame(game.id, run.id)).rejects.toBeInstanceOf(WinnerRequiredError);
    expect((await getGame(game.id)).status).toBe("active");

    const ended = await endGame(game.id, run.id, "team_b");
    expect(ended.winner).toBe("team_b");
  });

  it("ends a tied stacking game with no winner and sends all four to the back", async () => {
    const { run, game } = await setup();
    await addPoints(game.id, "team_a", 4);
    await addPoints(game.id, "team_b", 4);

    const ended = await endGame(game.id, run.id);

    expect(ended).toMatchObject({ status: "completed", winner: null });
    expect(await queueOrder(run.id)).toEqual(["w1", "w2", "a1", "a2", "b1", "b2"]);
  });

  it("requires an explicit winner for a tied winner_stays game", async () => {
    const { run, game } = await setup({ rotationStyle: "winner_stays" });

    await expect(endGame(game.id, run.id)).rejects.toBeInstanceOf(WinnerRequiredError);
  });

  it("allows a tied score_only game with no winner even under winner_stays", async () => {
    const { run, game } = await setup({ runMode: "score_only", rotationStyle: "winner_stays" }, false);

    const ended = await endGame(game.id, run.id);

    expect(ended).toMatchObject({ status: "completed", winner: null });
  });

  it("is idempotent for a game that already ended", async () => {
    const { run, game } = await setup({ runMode: "score_only" }, false);
    const first = await endGame(game.id, run.id);

    const second = await endGame(game.id, run.id, "team_b");

    expect(second.endedAt).toEqual(first.endedAt);
    expect(second.winner).toBeNull();
  });

  it("rejects a game id that belongs to another run", async () => {
    const { game } = await setup();
    const other = await createRunRow((await createUser("other")).id);

    await expect(endGame(game.id, other.run.id)).rejects.toBeInstanceOf(GameNotFoundError);
  });
});
