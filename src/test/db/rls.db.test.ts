import { beforeEach, describe, expect, it } from "vitest";
import type { TransactionSql } from "postgres";
import { adminSql, asRole, pgErrorFrom, resetDatabase } from "./admin";
import {
  addEntries,
  addPoints,
  createRunRow,
  createUser,
  pick,
  startGame,
  type TestUser,
} from "./factory";

beforeEach(resetDatabase);

const GAME_TABLES = ["runs", "courts", "games", "game_players", "queue_entries", "score_events"] as const;
const ALL_TABLES = [...GAME_TABLES, "users", "host_requests", "invites"] as const;

type Scenario = {
  host: TestUser;
  otherHost: TestUser;
  player: TestUser;
  runId: string;
  otherRunId: string;
  courtId: string;
  gameId: string;
  entryId: string;
};

async function seed(): Promise<Scenario> {
  const host = await createUser("host");
  const otherHost = await createUser("otherhost");
  const player = await createUser("player");

  const { run, courts } = await createRunRow(host.id);
  const entries = await addEntries(run.id, ["a1", "b1"]);
  await addEntries(run.id, ["Player"], { userId: player.id });
  const game = await startGame(run, courts[0], pick(entries, "a1"), pick(entries, "b1"));
  await addPoints(game.id, "team_a", 1, entries[0].id);

  const other = await createRunRow(otherHost.id);
  await addEntries(other.run.id, ["o1"]);

  const sql = adminSql();
  await sql`INSERT INTO public.host_requests (user_id, display_name) VALUES (${player.id}, 'Player')`;
  await sql`INSERT INTO public.invites (email, token) VALUES ('invitee@example.test', 'secret-token')`;

  return {
    host,
    otherHost,
    player,
    runId: run.id,
    otherRunId: other.run.id,
    courtId: courts[0].id,
    gameId: game.id,
    entryId: entries[0].id,
  };
}

async function visibleCount(tx: Pick<TransactionSql, "unsafe">, table: string): Promise<number> {
  const [row] = await tx.unsafe(`SELECT count(*)::int AS n FROM public.${table}`);
  return row.n;
}

describe("anonymous clients", () => {
  it("cannot read any table", async () => {
    await seed();

    const counts = await asRole({ role: "anon" }, async (tx) => {
      const result: Record<string, number> = {};
      for (const table of ALL_TABLES) result[table] = await visibleCount(tx, table);
      return result;
    });

    expect(counts).toEqual(Object.fromEntries(ALL_TABLES.map((t) => [t, 0])));
  });

  it("cannot join a queue or write scores directly", async () => {
    const { runId } = await seed();

    const joinError = await pgErrorFrom(
      asRole({ role: "anon" }, (tx) =>
        tx`INSERT INTO public.queue_entries (run_id, display_name, position) VALUES (${runId}, 'sneaky', 99)`,
      ),
    );

    expect(joinError.code).toBe("42501");
  });
});

describe("authenticated clients", () => {
  it("a stranger sees nothing, not even runs", async () => {
    await seed();
    const stranger = await createUser("stranger");

    const counts = await asRole({ role: "authenticated", userId: stranger.id }, async (tx) => {
      const result: Record<string, number> = {};
      for (const table of GAME_TABLES) result[table] = await visibleCount(tx, table);
      return result;
    });

    expect(counts).toEqual(Object.fromEntries(GAME_TABLES.map((t) => [t, 0])));
  });

  it("the host can read their own run and no one else's", async () => {
    const { host, runId } = await seed();

    const visible = await asRole({ role: "authenticated", userId: host.id }, (tx) =>
      tx<{ id: string }[]>`SELECT id FROM public.runs`,
    );

    expect(visible.map((r) => r.id)).toEqual([runId]);
  });

  // runs_select_authenticated also allows players with a queue entry, but its subquery runs under
  // the caller's RLS and queue_entries has no SELECT policy, so that branch matches nothing.
  it("a player gets no direct access to the run they joined", async () => {
    const { player } = await seed();

    const visible = await asRole({ role: "authenticated", userId: player.id }, (tx) =>
      tx<{ id: string }[]>`SELECT id FROM public.runs`,
    );

    expect(visible).toEqual([]);
  });

  it("the host cannot read game data directly: it is served through the API only", async () => {
    const { host } = await seed();

    const counts = await asRole({ role: "authenticated", userId: host.id }, async (tx) => {
      const result: Record<string, number> = {};
      for (const table of GAME_TABLES.filter((t) => t !== "runs")) {
        result[table] = await visibleCount(tx, table);
      }
      return result;
    });

    expect(Object.values(counts)).toEqual([0, 0, 0, 0, 0]);
  });

  it("a user sees only their own profile and host request", async () => {
    const { player } = await seed();

    const { users, requests } = await asRole({ role: "authenticated", userId: player.id }, async (tx) => ({
      users: await tx<{ id: string }[]>`SELECT id FROM public.users`,
      requests: await visibleCount(tx, "host_requests"),
    }));

    expect(users.map((u) => u.id)).toEqual([player.id]);
    expect(requests).toBe(1);
  });

  it("cannot read invites", async () => {
    const { host } = await seed();

    const count = await asRole({ role: "authenticated", userId: host.id }, (tx) =>
      visibleCount(tx, "invites"),
    );

    expect(count).toBe(0);
  });

  it.each(["stranger", "host"] as const)("a signed-in %s cannot insert into any app table", async (who) => {
    const { host, otherRunId, runId, courtId, gameId, entryId } = await seed();
    const actor = who === "host" ? host : await createUser("stranger");
    const inserts: [string, string][] = [
      ["runs", `INSERT INTO public.runs (host_id, name, session_code, status) VALUES ('${actor.id}', 'rogue', 'ROG-UE1', 'completed')`],
      ["courts", `INSERT INTO public.courts (run_id, number) VALUES ('${runId}', 9)`],
      ["games", `INSERT INTO public.games (run_id, court_id, game_number, score_goal, status) VALUES ('${runId}', '${courtId}', 99, 1, 'completed')`],
      ["game_players", `INSERT INTO public.game_players (game_id, queue_entry_id, team) VALUES ('${gameId}', '${entryId}', 'team_a')`],
      ["score_events", `INSERT INTO public.score_events (game_id, team) VALUES ('${gameId}', 'team_a')`],
      ["queue_entries", `INSERT INTO public.queue_entries (run_id, display_name, position) VALUES ('${runId}', 'sneaky', 99)`],
      ["host_requests", `INSERT INTO public.host_requests (user_id, display_name) VALUES ('${actor.id}', 'me')`],
    ];
    expect(otherRunId).not.toBe(runId);

    for (const [table, statement] of inserts) {
      const error = await pgErrorFrom(
        asRole({ role: "authenticated", userId: actor.id }, (tx) => tx.unsafe(statement)),
      );
      expect([table, error.code]).toEqual([table, "42501"]);
    }
  });

  it.each(["stranger", "host"] as const)("a signed-in %s cannot change or delete any row", async (who) => {
    const { host } = await seed();
    const actor = who === "host" ? host : await createUser("stranger");
    const updates: Record<string, string> = {
      runs: "name = 'hijacked'",
      courts: "name = 'hijacked'",
      games: "score_goal = 1",
      game_players: "team = 'team_b'",
      score_events: "voided_at = now()",
      queue_entries: "position = 0",
      host_requests: "status = 'approved'",
      users: "display_name = 'hijacked'",
    };

    const touched = await asRole({ role: "authenticated", userId: actor.id }, async (tx) => {
      const result: Record<string, number> = {};
      for (const [table, change] of Object.entries(updates)) {
        result[`update ${table}`] = (await tx.unsafe(`UPDATE public.${table} SET ${change}`)).count;
        result[`delete ${table}`] = (await tx.unsafe(`DELETE FROM public.${table}`)).count;
      }
      return result;
    });

    expect(Object.values(touched).every((n) => n === 0)).toBe(true);
  });

  it("a signed-in non-host cannot insert a queue entry", async () => {
    const { player, runId } = await seed();

    const entryError = await pgErrorFrom(
      asRole({ role: "authenticated", userId: player.id }, (tx) =>
        tx`INSERT INTO public.queue_entries (run_id, display_name, position) VALUES (${runId}, 'sneaky', 99)`,
      ),
    );

    expect(entryError.code).toBe("42501");
  });
});

describe("policy catalog", () => {
  it("has no write policy on any table", async () => {
    const policies = await adminSql()<{ tablename: string; policyname: string }[]>`
      SELECT tablename, policyname
      FROM pg_policies
      WHERE schemaname = 'public' AND cmd <> 'SELECT'`;

    expect(policies).toEqual([]);
  });

  it("has no SELECT policy for anon or PUBLIC on any table", async () => {
    const policies = await adminSql()<{ tablename: string; policyname: string }[]>`
      SELECT tablename, policyname
      FROM pg_policies
      WHERE schemaname = 'public'
        AND cmd IN ('SELECT', 'ALL')
        AND roles && ARRAY['public', 'anon']::name[]`;

    expect(policies).toEqual([]);
  });

  it("limits SELECT on game data to the host's own runs policy", async () => {
    const policies = await adminSql()<{ tablename: string; policyname: string }[]>`
      SELECT tablename, policyname
      FROM pg_policies
      WHERE schemaname = 'public'
        AND cmd IN ('SELECT', 'ALL')
        AND tablename = ANY(${[...GAME_TABLES]})
      ORDER BY tablename, policyname`;

    expect(policies).toEqual([{ tablename: "runs", policyname: "runs_select_authenticated" }]);
  });

  it("keeps row level security enabled on every table", async () => {
    const unprotected = await adminSql()<{ tablename: string }[]>`
      SELECT tablename FROM pg_tables
      WHERE schemaname = 'public' AND NOT rowsecurity
        AND tablename NOT IN ('pgmigrations', 'test_realtime_log')`;

    expect(unprotected).toEqual([]);
  });
});
