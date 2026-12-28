// The app writes with Drizzle as the BYPASSRLS postgres role. These policies only let a signed-in
// browser skip the API: no host approval, no run-mode, court or score rules. SELECT policies stay.
const WRITE_POLICIES = [
  ["runs", "runs_insert"],
  ["runs", "runs_update"],
  ["games", "games_insert"],
  ["games", "games_update"],
  ["game_players", "game_players_insert"],
  ["score_events", "score_events_insert"],
  ["score_events", "score_events_update"],
  ["queue_entries", "queue_entries_update"],
  ["host_requests", "host_requests_insert_own"],
  ["users", "users_update_own"],
];

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function up(pgm) {
  for (const [table, policy] of WRITE_POLICIES) {
    pgm.sql(`DROP POLICY IF EXISTS ${policy} ON public.${table}`);
  }
}

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function down(pgm) {
  const hostsRun = (table) =>
    `EXISTS (SELECT 1 FROM public.runs WHERE runs.id = ${table}.run_id AND runs.host_id = auth.uid())`;
  const hostsGame = (table) =>
    `EXISTS (SELECT 1 FROM public.games g JOIN public.runs r ON r.id = g.run_id WHERE g.id = ${table}.game_id AND r.host_id = auth.uid())`;

  const insert = (table, policy, check) =>
    pgm.sql(`CREATE POLICY ${policy} ON public.${table} FOR INSERT TO authenticated WITH CHECK (${check})`);
  const update = (table, policy, check) =>
    pgm.sql(
      `CREATE POLICY ${policy} ON public.${table} FOR UPDATE TO authenticated USING (${check}) WITH CHECK (${check})`,
    );

  insert("runs", "runs_insert", "host_id = auth.uid()");
  update("runs", "runs_update", "host_id = auth.uid()");
  insert("games", "games_insert", hostsRun("games"));
  update("games", "games_update", hostsRun("games"));
  insert("game_players", "game_players_insert", hostsGame("game_players"));
  insert("score_events", "score_events_insert", hostsGame("score_events"));
  update("score_events", "score_events_update", hostsGame("score_events"));
  update("queue_entries", "queue_entries_update", hostsRun("queue_entries"));
  insert(
    "host_requests",
    "host_requests_insert_own",
    "user_id = auth.uid() AND status = 'pending'::public.host_request_status",
  );
  update("users", "users_update_own", "auth.uid() = id");
}
