/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

const TABLES = ['games', 'courts', 'queue_entries', 'runs'];

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.broadcast_run_change()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = ''
    AS $$
    DECLARE
      v_row jsonb;
      v_run_id text;
    BEGIN
      IF TG_OP = 'UPDATE' AND to_jsonb(OLD) = to_jsonb(NEW) THEN
        RETURN NULL;
      END IF;

      IF TG_OP = 'DELETE' THEN
        v_row := to_jsonb(OLD);
      ELSE
        v_row := to_jsonb(NEW);
      END IF;

      IF TG_TABLE_NAME = 'runs' THEN
        v_run_id := v_row ->> 'id';
      ELSE
        v_run_id := v_row ->> 'run_id';
      END IF;

      BEGIN
        PERFORM realtime.send(
          jsonb_build_object('table', TG_TABLE_NAME, 'id', v_row ->> 'id'),
          'changed',
          'run:' || v_run_id,
          false
        );
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'broadcast_run_change failed: %', SQLERRM;
      END;

      RETURN NULL;
    END;
    $$
  `);

  pgm.sql(`REVOKE ALL ON FUNCTION public.broadcast_run_change() FROM PUBLIC, anon, authenticated`);

  for (const table of TABLES) {
    pgm.sql(`
      CREATE TRIGGER trg_broadcast_${table}
      AFTER INSERT OR UPDATE OR DELETE ON public.${table}
      FOR EACH ROW EXECUTE FUNCTION public.broadcast_run_change()
    `);
  }
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  for (const table of TABLES) {
    pgm.sql(`DROP TRIGGER IF EXISTS trg_broadcast_${table} ON public.${table}`);
  }
  pgm.sql(`DROP FUNCTION IF EXISTS public.broadcast_run_change()`);
};
