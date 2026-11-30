import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { games } from "@/db/schema";
import { eq } from "drizzle-orm";
import { joinQueue, updateQueueEntryStatus } from "@/services/queue.service";
import { resetDatabase } from "./admin";
import {
  addEntries,
  completeGame,
  createRunRow,
  createUser,
  pick,
  positionOf,
  queueOrder,
  startGame,
} from "./factory";

beforeEach(resetDatabase);

const NAMES = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];

async function setup(overrides: Parameters<typeof createRunRow>[1] = {}, names = NAMES) {
  const host = await createUser();
  const { run, courts } = await createRunRow(host.id, overrides);
  const entries = await addEntries(run.id, names);
  return { run, courts, entries };
}

describe("rotate_all (stacking)", () => {
  it("sends winners then losers behind everyone waiting", async () => {
    const { run, courts, entries } = await setup();
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));

    await completeGame(game.id, "team_a");

    expect(await queueOrder(run.id)).toEqual(["p5", "p6", "p7", "p8", "p1", "p2", "p3", "p4"]);
  });

  it("stacks the next winners above the previous losers, with no priority for earlier wins", async () => {
    const { run, courts, entries } = await setup();
    const first = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));
    await completeGame(first.id, "team_a");

    const second = await startGame(run, courts[0], pick(entries, "p5", "p6"), pick(entries, "p7", "p8"));
    await completeGame(second.id, "team_a");

    expect(await queueOrder(run.id)).toEqual(["p1", "p2", "p5", "p6", "p3", "p4", "p7", "p8"]);
  });

  it("puts a late joiner at the very bottom, below the losers", async () => {
    const { run, courts, entries } = await setup();
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));
    await completeGame(game.id, "team_a");

    await joinQueue(run.id, "late");

    expect(await queueOrder(run.id)).toEqual(["p5", "p6", "p7", "p8", "p1", "p2", "p3", "p4", "late"]);
  });

  it("sends all four to the back in their old order when there is no winner", async () => {
    const { run, courts, entries } = await setup();
    const game = await startGame(run, courts[0], pick(entries, "p3", "p4"), pick(entries, "p5", "p6"));

    await completeGame(game.id, null);

    expect(await queueOrder(run.id)).toEqual(["p1", "p2", "p7", "p8", "p3", "p4", "p5", "p6"]);
  });

  it("rotates only when the game transitions to completed", async () => {
    const { run, courts, entries } = await setup();
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));

    await db.update(games).set({ winner: "team_a" }).where(eq(games.id, game.id));
    expect(await queueOrder(run.id)).toEqual(NAMES);

    await completeGame(game.id, "team_a");
    const afterRotation = await queueOrder(run.id);

    await db.update(games).set({ status: "completed" }).where(eq(games.id, game.id));
    expect(await queueOrder(run.id)).toEqual(afterRotation);
  });

  it("never moves removed entries", async () => {
    const { run, courts, entries } = await setup();
    const [p6] = pick(entries, "p6");
    await updateQueueEntryStatus(run.id, p6.id, "removed");
    const positionBefore = await positionOf(p6.id);
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));

    await completeGame(game.id, "team_a");

    expect(await positionOf(p6.id)).toBe(positionBefore);
    expect(await queueOrder(run.id)).toEqual(["p5", "p7", "p8", "p1", "p2", "p3", "p4"]);
  });

  it("treats marked-out entries as waiting: they are re-slotted with everyone else", async () => {
    const { run, courts, entries } = await setup();
    const [p6] = pick(entries, "p6");
    await updateQueueEntryStatus(run.id, p6.id, "marked_out");
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));

    await completeGame(game.id, "team_a");

    expect(await queueOrder(run.id)).toEqual(["p5", "p6", "p7", "p8", "p1", "p2", "p3", "p4"]);
  });

  it("leaves players on other courts in their slots and rotates only waiting players and the finished game", async () => {
    const { run, courts, entries } = await setup(
      { courtCount: 2 },
      ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9", "p10", "p11", "p12"],
    );
    const court1 = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));
    await startGame(run, courts[1], pick(entries, "p5", "p6"), pick(entries, "p7", "p8"));
    const positionsOnCourt2 = await Promise.all(pick(entries, "p5", "p6", "p7", "p8").map((e) => positionOf(e.id)));

    await completeGame(court1.id, "team_a");

    expect(await Promise.all(pick(entries, "p5", "p6", "p7", "p8").map((e) => positionOf(e.id)))).toEqual(
      positionsOnCourt2,
    );
    // The finished game reuses the slots of its own four players and of the waiting players,
    // so the court-2 players keep positions 5-8 and sit ahead of the court-1 players.
    expect(await queueOrder(run.id)).toEqual([
      "p9", "p10", "p11", "p12", "p5", "p6", "p7", "p8", "p1", "p2", "p3", "p4",
    ]);
  });

  it("puts a waiting player who lost their last game below waiting players who did not", async () => {
    const { run, courts, entries } = await setup({}, ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9", "p10"]);
    const first = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));
    await completeGame(first.id, "team_a");
    // Queue is now p5 p6 p7 p8 p9 p10 p1 p2 p3 p4 (winners above losers).
    const second = await startGame(run, courts[0], pick(entries, "p5", "p6"), pick(entries, "p7", "p8"));

    await completeGame(second.id, "team_b");

    // Waiting: p9 p10 (never played), p1 p2 (won), p3 p4 (lost). Segment 1 ends at the last
    // waiting player who has not lost, so losers p3 p4 stay behind the winners p7 p8.
    expect(await queueOrder(run.id)).toEqual(["p9", "p10", "p1", "p2", "p7", "p8", "p3", "p4", "p5", "p6"]);
  });
});

describe("winner_stays", () => {
  it("sends only the losing side to the back; winners keep their positions", async () => {
    const { run, courts, entries } = await setup({ rotationStyle: "winner_stays" });
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));
    const winnerPositions = await Promise.all(pick(entries, "p1", "p2").map((e) => positionOf(e.id)));

    await completeGame(game.id, "team_a");

    expect(await Promise.all(pick(entries, "p1", "p2").map((e) => positionOf(e.id)))).toEqual(winnerPositions);
    expect(await queueOrder(run.id)).toEqual(["p1", "p2", "p5", "p6", "p7", "p8", "p3", "p4"]);
  });

  it("sends all four to the back when there is no winner", async () => {
    const { run, courts, entries } = await setup({ rotationStyle: "winner_stays" });
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));

    await completeGame(game.id, null);

    expect(await queueOrder(run.id)).toEqual(["p5", "p6", "p7", "p8", "p1", "p2", "p3", "p4"]);
  });
});

describe("score_only", () => {
  it("never rotates the queue", async () => {
    const { run, courts, entries } = await setup({ runMode: "score_only" });
    const game = await startGame(run, courts[0], pick(entries, "p1", "p2"), pick(entries, "p3", "p4"));

    await completeGame(game.id, "team_a");

    expect(await queueOrder(run.id)).toEqual(NAMES);
  });
});
