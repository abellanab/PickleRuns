/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function up(pgm) {
  pgm.sql("ALTER TABLE public.courts ADD CONSTRAINT uq_courts_id_run_id UNIQUE (id, run_id)");
  pgm.sql(`
    ALTER TABLE public.games
    ADD CONSTRAINT games_court_run_fkey FOREIGN KEY (court_id, run_id)
    REFERENCES public.courts (id, run_id) NOT VALID
  `);
  // Fails naming the first offending (court_id, run_id) if a game already sits on another run's
  // court. The migration then rolls back; list and fix those games before running it again:
  //   SELECT g.id, g.run_id, g.court_id, c.run_id AS court_run_id FROM public.games g
  //   JOIN public.courts c ON c.id = g.court_id WHERE c.run_id <> g.run_id;
  pgm.sql("ALTER TABLE public.games VALIDATE CONSTRAINT games_court_run_fkey");
}

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function down(pgm) {
  pgm.sql("ALTER TABLE public.games DROP CONSTRAINT IF EXISTS games_court_run_fkey");
  pgm.sql("ALTER TABLE public.courts DROP CONSTRAINT IF EXISTS uq_courts_id_run_id");
}
