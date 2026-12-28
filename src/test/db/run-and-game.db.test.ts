import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { courts, gamePlayers, runs } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { CourtNotFoundError, CourtOccupiedError } from "@/services/court.service";
import {
  InvalidEntryIdsError,
  InvalidRosterError,
  PlayerUnavailableError,
  createGame,
  endGame,
} from "@/services/game.service";
import { HostAlreadyHasActiveRunError, RunCompletedError, closeRun, createRun, getRunByCode } from "@/services/run.service";
import type { CreateRunInput } from "@/validators";
import { pgErrorFrom, resetDatabase } from "./admin";
import { addEntries, addPoints, createRunRow, createUser, pick, startGame } from "./factory";

beforeEach(resetDatabase);

let codeCounter = 0;

function runInput(hostId: string, overrides: Partial<CreateRunInput> = {}): CreateRunInput & { hostId: string } {
  codeCounter += 1;
  return {
    hostId,
    name: "Friday run",
    runMode: "score_and_queue",
    rotationStyle: "rotate_all",
    courtCount: 1,
    scoreGoal: 11,
    winByTwo: false,
    sessionCode: `ABC-${String(codeCounter).padStart(3, "0")}`,
    ...overrides,
  };
}

describe("createRun", () => {
  it("creates the run with one numbered court per court_count and stores court colors", async () => {
    const host = await createUser();

    const run = await createRun(
      runInput(host.id, { courtCount: 3, courtColors: ["#35f1e6", null, "#9e35f1"] }),
    );

    const rows = await db.select().from(courts).where(eq(courts.runId, run.id)).orderBy(asc(courts.number));
    expect(rows.map((c) => [c.number, c.color])).toEqual([
      [1, "#35f1e6"],
      [2, null],
      [3, "#9e35f1"],
    ]);
  });

  it("leaves courts without a color when none are given", async () => {
    const host = await createUser();

    const run = await createRun(runInput(host.id, { courtCount: 2 }));

    const rows = await db.select().from(courts).where(eq(courts.runId, run.id));
    expect(rows.map((c) => c.color)).toEqual([null, null]);
  });

  it("rolls the whole run back when a court color is rejected by the database", async () => {
    const host = await createUser();

    await expect(createRun(runInput(host.id, { courtColors: ["#000000" as "#35f1e6"] }))).rejects.toThrow();

    expect(await db.select().from(runs)).toEqual([]);
    expect(await db.select().from(courts)).toEqual([]);
  });

  it("picks a new code when the given one is taken", async () => {
    const [hostA, hostB] = [await createUser("a"), await createUser("b")];
    const first = await createRun(runInput(hostA.id));

    const second = await createRun(runInput(hostB.id, { sessionCode: first.sessionCode }));

    expect(second.sessionCode).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect(second.sessionCode).not.toBe(first.sessionCode);
    expect(await db.select().from(courts).where(eq(courts.runId, second.id))).toHaveLength(1);
  });

  it("finds a run however its code was typed", async () => {
    const host = await createUser();
    const run = await createRun(runInput(host.id, { sessionCode: "QWE-456" }));

    for (const typed of ["QWE-456", "qwe-456", "qwe456", " qwe 456 "]) {
      expect((await getRunByCode(typed))?.id).toBe(run.id);
    }
  });

  it("allows only one open run per host", async () => {
    const host = await createUser();
    await createRun(runInput(host.id));

    await expect(createRun(runInput(host.id))).rejects.toBeInstanceOf(HostAlreadyHasActiveRunError);
  });

  it("lets the host start a new run once the previous one is closed", async () => {
    const host = await createUser();
    const first = await createRun(runInput(host.id));
    await closeRun(first.id);

    const second = await createRun(runInput(host.id));

    expect(second.id).not.toBe(first.id);
  });

  it("lets different hosts each have an open run", async () => {
    const [hostA, hostB] = [await createUser("a"), await createUser("b")];

    await createRun(runInput(hostA.id));

    await expect(createRun(runInput(hostB.id))).resolves.toMatchObject({ hostId: hostB.id });
  });
});

describe("createGame", () => {
  async function setup(overrides: Parameters<typeof createRunRow>[1] = {}) {
    const host = await createUser();
    const { run, courts: courtRows } = await createRunRow(host.id, overrides);
    const entries = await addEntries(run.id, ["a1", "a2", "b1", "b2", "w1"]);
    return { host, run, court: courtRows[0], courts: courtRows, entries };
  }

  it("starts the game as active on the court, copies the goal and rosters both sides", async () => {
    const { run, court, entries } = await setup({ scoreGoal: 15 });

    const game = await createGame(run.id, court.id, pick(entries, "a1", "a2").map((e) => e.id), pick(entries, "b1", "b2").map((e) => e.id));

    expect(game).toMatchObject({ status: "active", gameNumber: 1, scoreGoal: 15, courtId: court.id });
    expect(game.startedAt).not.toBeNull();
    const roster = await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, game.id));
    const teamOf = (name: string) => roster.find((r) => r.queueEntryId === pick(entries, name)[0].id)?.team;
    expect([teamOf("a1"), teamOf("a2"), teamOf("b1"), teamOf("b2")]).toEqual(["team_a", "team_a", "team_b", "team_b"]);
  });

  it("accepts singles and 1v2 rosters", async () => {
    const { run, courts: courtRows, entries } = await setup({ courtCount: 2 });
    const [a1, a2, b1, b2, w1] = entries.map((e) => e.id);

    await expect(createGame(run.id, courtRows[0].id, [a1], [b1])).resolves.toBeDefined();
    await expect(createGame(run.id, courtRows[1].id, [w1], [a2, b2])).resolves.toBeDefined();
  });

  it("numbers games per run in sequence", async () => {
    const { run, court, entries } = await setup();
    const [a1, a2, b1, b2] = entries.map((e) => e.id);
    const first = await createGame(run.id, court.id, [a1, a2], [b1, b2]);
    await endGame(first.id, run.id, "team_a");

    const second = await createGame(run.id, court.id, [a1, a2], [b1, b2]);

    expect(second.gameNumber).toBe(2);
  });

  it.each([
    ["an empty side", [0, 2]],
    ["three players on a side", [3, 1]],
    ["a 1v3 split", [1, 3]],
  ])("rejects %s", async (_label, [sizeA, sizeB]) => {
    const { run, court, entries } = await setup();
    const ids = entries.map((e) => e.id);

    await expect(
      createGame(run.id, court.id, ids.slice(0, sizeA), ids.slice(sizeA, sizeA + sizeB)),
    ).rejects.toBeInstanceOf(InvalidRosterError);
  });

  it("rejects the same player on both sides", async () => {
    const { run, court, entries } = await setup();

    await expect(
      createGame(run.id, court.id, [entries[0].id, entries[1].id], [entries[1].id, entries[2].id]),
    ).rejects.toBeInstanceOf(InvalidRosterError);
  });

  it("allows an empty roster only in score_only runs", async () => {
    const scoreOnly = await setup({ runMode: "score_only" });
    const game = await createGame(scoreOnly.run.id, scoreOnly.court.id, [], []);
    expect(await db.select().from(gamePlayers).where(eq(gamePlayers.gameId, game.id))).toEqual([]);

    await expect(
      createGame(scoreOnly.run.id, scoreOnly.courts[0].id, [scoreOnly.entries[0].id], [scoreOnly.entries[1].id]),
    ).rejects.toBeInstanceOf(InvalidRosterError);

    const queued = await setup();
    await expect(createGame(queued.run.id, queued.court.id, [], [])).rejects.toBeInstanceOf(InvalidRosterError);
  });

  it("rejects players who are marked out", async () => {
    const { host, run, court, entries } = await setup();
    const [out] = await addEntries(run.id, ["out"], { status: "marked_out", userId: host.id });

    await expect(
      createGame(run.id, court.id, [entries[0].id, out.id], [entries[1].id, entries[2].id]),
    ).rejects.toBeInstanceOf(PlayerUnavailableError);
  });

  it("rejects players who are already on another court", async () => {
    const { run, courts: courtRows, entries } = await setup({ courtCount: 2 });
    await startGame(run, courtRows[0], pick(entries, "a1", "a2"), pick(entries, "b1", "b2"));

    await expect(
      createGame(run.id, courtRows[1].id, [entries[0].id], [entries[4].id]),
    ).rejects.toBeInstanceOf(PlayerUnavailableError);
  });

  it("rejects queue entries from another run", async () => {
    const { run, court, entries } = await setup();
    const other = await createRunRow((await createUser("other")).id);
    const [stranger] = await addEntries(other.run.id, ["stranger"]);

    await expect(
      createGame(run.id, court.id, [entries[0].id], [stranger.id]),
    ).rejects.toBeInstanceOf(InvalidEntryIdsError);
  });

  it("rejects a second game on a court that already has an open one", async () => {
    const { run, court, entries } = await setup();
    await startGame(run, court, pick(entries, "a1"), pick(entries, "b1"));

    await expect(
      createGame(run.id, court.id, [entries[1].id], [entries[3].id]),
    ).rejects.toBeInstanceOf(CourtOccupiedError);
  });

  it("rejects a court that belongs to another run", async () => {
    const { run, entries } = await setup();
    const other = await createRunRow((await createUser("other")).id);

    await expect(
      createGame(run.id, other.courts[0].id, [entries[0].id], [entries[2].id]),
    ).rejects.toBeInstanceOf(CourtNotFoundError);
  });

  it("rejects new games once the run is completed", async () => {
    const { run, court, entries } = await setup();
    await closeRun(run.id);

    await expect(
      createGame(run.id, court.id, [entries[0].id], [entries[2].id]),
    ).rejects.toBeInstanceOf(RunCompletedError);
  });
});

describe("constraints", () => {
  it("rejects a second open run for the same host at the database level", async () => {
    const host = await createUser();
    await createRunRow(host.id, { status: "lobby" });

    const error = await pgErrorFrom(createRunRow(host.id, { status: "active" }));

    expect(error).toMatchObject({ code: "23505", constraint_name: "uq_runs_one_open_per_host" });
  });

  it("allows many completed runs for one host", async () => {
    const host = await createUser();
    await createRunRow(host.id, { status: "completed" });

    await expect(createRunRow(host.id, { status: "completed" })).resolves.toBeDefined();
  });

  it("rejects two open games on one court", async () => {
    const host = await createUser();
    const { run, courts: courtRows } = await createRunRow(host.id);
    const entries = await addEntries(run.id, ["a", "b", "c", "d"]);
    await startGame(run, courtRows[0], pick(entries, "a"), pick(entries, "b"));

    const error = await pgErrorFrom(startGame(run, courtRows[0], pick(entries, "c"), pick(entries, "d")));

    expect(error).toMatchObject({ code: "23505", constraint_name: "uq_games_court_open" });
  });

  it("rejects a game on a court that belongs to another run", async () => {
    const mine = await createRunRow((await createUser("mine")).id);
    const theirs = await createRunRow((await createUser("theirs")).id);

    const error = await pgErrorFrom(startGame(mine.run, theirs.courts[0], [], []));

    expect(error).toMatchObject({ code: "23503", constraint_name: "games_court_run_fkey" });
  });

  it("rejects a duplicate court number within a run", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);

    const error = await pgErrorFrom(db.insert(courts).values({ runId: run.id, number: 1 }));

    expect(error).toMatchObject({ code: "23505", constraint_name: "uq_courts_run_id_number" });
  });

  it("rejects a court color outside the palette but accepts null", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);

    const error = await pgErrorFrom(db.insert(courts).values({ runId: run.id, number: 2, color: "#ffffff" }));
    expect(error).toMatchObject({ code: "23514", constraint_name: "courts_color_check" });

    await expect(db.insert(courts).values({ runId: run.id, number: 3, color: null })).resolves.toBeDefined();
  });

  it("allows score events with no queue entry", async () => {
    const host = await createUser();
    const { run, courts: courtRows } = await createRunRow(host.id, { runMode: "score_only" });
    const game = await startGame(run, courtRows[0], [], []);

    await expect(addPoints(game.id, "team_a", 1, null)).resolves.toBeUndefined();
  });
});
