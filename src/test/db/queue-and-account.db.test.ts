import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { deleteAccount, getProfile, updateDisplayName } from "@/services/profile.service";
import {
  MAX_ACTIVE_QUEUE_ENTRIES,
  MAX_TOTAL_QUEUE_ENTRIES,
  QueueFullError,
  QueueNameTakenError,
  QueueOrderStaleError,
  joinQueue,
  joinQueueAsHost,
  AlreadyInQueueError,
  getQueueForRun,
  reorderQueue,
  updateQueueEntryStatus,
} from "@/services/queue.service";
import { adminSql, resetDatabase } from "./admin";
import {
  addEntries,
  addPoints,
  completeGame,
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

  it("resumes the browser's place until removal, including when out or on court", async () => {
    const host = await createUser();
    const { run, courts } = await createRunRow(host.id);
    const { entry } = await joinQueue(run.id, "Ben");
    const resume = () => joinQueue(run.id, "Sam", null, entry.id);
    expect((await resume()).entry.id).toBe(entry.id);
    await updateQueueEntryStatus(run.id, entry.id, "marked_out");
    expect((await resume()).entry.id).toBe(entry.id);
    await updateQueueEntryStatus(run.id, entry.id, "waiting");
    const { entry: opponent } = await joinQueue(run.id, "Ella");
    await startGame(run, courts[0], [entry], [opponent]);
    expect((await resume()).entry.id).toBe(entry.id);
  });

  it("allows other browsers, other runs, and a new place after removal", async () => {
    const { run } = await createRunRow((await createUser()).id);
    const other = await createRunRow((await createUser()).id);
    const [a, b] = await Promise.all([joinQueue(run.id, "Ana"), joinQueue(run.id, "Ben")]);
    expect(a.entry.id).not.toBe(b.entry.id);
    const first = a.entry.id;
    expect((await joinQueue(other.run.id, "Ana", null, first)).entry.runId).toBe(other.run.id);
    await updateQueueEntryStatus(run.id, first, "removed");
    expect((await joinQueue(run.id, "Ana", null, first)).entry.id).not.toBe(first);
    expect(await queueOrder(run.id)).toEqual(["Ben", "Ana"]);
  });

  it("adds a second person using the same account in another browser as a guest", async () => {
    const host = await createUser();
    const player = await createUser("player");
    const { run } = await createRunRow(host.id);

    const first = await joinQueue(run.id, "Ana", player.id);
    const second = await joinQueue(run.id, "Ben", player.id);

    expect(first.entry.userId).toBe(player.id);
    expect(second.entry.userId).toBeNull();
    expect(await queueOrder(run.id)).toEqual(["Ana", "Ben"]);
  });

  it("admits just one concurrent claim for a name, including host self-join", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    const claims = await Promise.allSettled([
      joinQueue(run.id, "José M."),
      joinQueue(run.id, "JOSE\u0301   m"),
      joinQueueAsHost(run.id, host.id, "Ｊosé M"),
    ]);
    expect(claims.filter((claim) => claim.status === "fulfilled")).toHaveLength(1);
    for (const claim of claims) {
      if (claim.status === "rejected") expect(claim.reason).toBeInstanceOf(QueueNameTakenError);
    }
    expect(await queueOrder(run.id)).toHaveLength(1);
  });

  it("reserves names on court and marked out, but releases them after removal", async () => {
    const host = await createUser();
    const { run, courts } = await createRunRow(host.id);
    const entries = await addEntries(run.id, ["Ana", "Ben", "Cara", "Dom", "O’Neil"]);
    await startGame(run, courts[0], entries.slice(0, 2), entries.slice(2, 4));
    await updateQueueEntryStatus(run.id, entries[4].id, "marked_out");
    await expect(joinQueue(run.id, "ANA")).rejects.toBeInstanceOf(QueueNameTakenError);
    await expect(joinQueue(run.id, "O'Neil")).rejects.toBeInstanceOf(QueueNameTakenError);
    await updateQueueEntryStatus(run.id, entries[4].id, "removed");
    await joinQueue(run.id, "O'Neil");
    await expect(updateQueueEntryStatus(run.id, entries[4].id, "waiting")).rejects.toBeInstanceOf(QueueNameTakenError);
    await expect(joinQueue(run.id, "Ana R.")).resolves.toMatchObject({ position: 7 });
  });

  it("allows the same name across runs and rolls back profile edits that collide in any open run", async () => {
    const player = await createUser("Sam");
    const first = await createRunRow((await createUser()).id);
    const second = await createRunRow((await createUser()).id);
    await joinQueue(first.run.id, "Sam", player.id);
    await joinQueue(second.run.id, "Sam", player.id);
    await joinQueue(second.run.id, "Alex");
    await expect(updateDisplayName(player.id, "alex")).rejects.toBeInstanceOf(QueueNameTakenError);
    expect((await getProfile(player.id)).displayName).toBe("Sam");
    expect(await queueOrder(first.run.id)).toEqual(["Sam"]);
    await updateDisplayName(player.id, "SAM");
    expect(await queueOrder(second.run.id)).toEqual(["SAM", "Alex"]);
  });

  it("serializes a profile rename against a guest claiming that name", async () => {
    const player = await createUser("Ben");
    const { run } = await createRunRow((await createUser()).id);
    await joinQueue(run.id, "Ben", player.id);
    const claims = await Promise.allSettled([updateDisplayName(player.id, "Ana"), joinQueue(run.id, "ANA")]);
    expect(claims.filter((claim) => claim.status === "fulfilled")).toHaveLength(1);
    expect(claims.find((claim) => claim.status === "rejected")?.reason).toBeInstanceOf(QueueNameTakenError);
    expect((await queueOrder(run.id)).filter((name) => name.toUpperCase() === "ANA")).toHaveLength(1);
  });

  it("stops accepting players at the active limit", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    await addEntries(run.id, Array.from({ length: MAX_ACTIVE_QUEUE_ENTRIES }, (_, i) => `p${i}`));

    const error = await joinQueue(run.id, "one too many").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(QueueFullError);
    expect((error as QueueFullError).message).toMatch(/run is full/);
  });

  it("ignores removed players who never played", async () => {
    const host = await createUser();
    const { run } = await createRunRow(host.id);
    await addEntries(run.id, Array.from({ length: MAX_TOTAL_QUEUE_ENTRIES + 5 }, (_, i) => `gone${i}`), {
      status: "removed",
    });

    await expect(joinQueue(run.id, "real player")).resolves.toMatchObject({
      position: MAX_TOTAL_QUEUE_ENTRIES + 6,
    });
  });

  it("counts removed players who played toward the total limit but not the active limit", async () => {
    const host = await createUser();
    const { run, courts } = await createRunRow(host.id);
    const gone = await addEntries(
      run.id,
      Array.from({ length: MAX_TOTAL_QUEUE_ENTRIES - 11 }, (_, i) => `gone${i}`),
      { status: "removed" },
    );
    const game = await startGame(run, courts[0], gone, []);
    await completeGame(game.id, "team_a");
    await addEntries(run.id, Array.from({ length: 10 }, (_, i) => `p${i}`));

    await expect(joinQueue(run.id, "last seat")).resolves.toMatchObject({ position: MAX_TOTAL_QUEUE_ENTRIES });

    const error = await joinQueue(run.id, "over the total").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(QueueFullError);
    expect((error as QueueFullError).message).toMatch(/player limit/);
  });
});

describe("getQueueForRun", () => {
  it("sends paid status only to the host and account ids to nobody", async () => {
    const host = await createUser();
    const player = await createUser("player");
    const { run } = await createRunRow(host.id);
    await joinQueue(run.id, "Ana", player.id);

    const [asViewer] = (await getQueueForRun(run.id, false)).waiting;
    const [asHost] = (await getQueueForRun(run.id, true)).waiting;

    expect(asViewer).not.toHaveProperty("paid");
    expect(asViewer).not.toHaveProperty("userId");
    expect(asHost).toMatchObject({ displayName: "Ana", paid: false });
    expect(asHost).not.toHaveProperty("userId");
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
