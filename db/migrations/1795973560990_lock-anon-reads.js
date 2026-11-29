/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.sql(`DROP POLICY IF EXISTS courts_select ON public.courts`);
  pgm.sql(`DROP POLICY IF EXISTS game_players_select ON public.game_players`);
  pgm.sql(`DROP POLICY IF EXISTS games_select ON public.games`);
  pgm.sql(`DROP POLICY IF EXISTS queue_entries_select ON public.queue_entries`);
  pgm.sql(`DROP POLICY IF EXISTS score_events_select ON public.score_events`);
  pgm.sql(`DROP POLICY IF EXISTS runs_select_anon ON public.runs`);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  pgm.sql(`CREATE POLICY courts_select ON public.courts AS PERMISSIVE FOR SELECT TO PUBLIC USING (true)`);
  pgm.sql(`CREATE POLICY game_players_select ON public.game_players AS PERMISSIVE FOR SELECT TO PUBLIC USING (true)`);
  pgm.sql(`CREATE POLICY games_select ON public.games AS PERMISSIVE FOR SELECT TO PUBLIC USING (true)`);
  pgm.sql(`CREATE POLICY queue_entries_select ON public.queue_entries AS PERMISSIVE FOR SELECT TO PUBLIC USING (true)`);
  pgm.sql(`CREATE POLICY score_events_select ON public.score_events AS PERMISSIVE FOR SELECT TO PUBLIC USING (true)`);
  pgm.sql(`CREATE POLICY runs_select_anon ON public.runs AS PERMISSIVE FOR SELECT TO anon USING (true)`);
};
