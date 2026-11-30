/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export const up = (pgm) => {
  pgm.sql(`ALTER TABLE public.score_events ALTER COLUMN queue_entry_id DROP NOT NULL`);
};

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export const down = (pgm) => {
  pgm.sql(`ALTER TABLE public.score_events ALTER COLUMN queue_entry_id SET NOT NULL`);
};
