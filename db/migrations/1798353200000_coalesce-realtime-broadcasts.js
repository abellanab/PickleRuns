// One message per run per statement for queue_entries: the rotation trigger rewrites the whole queue
// in one UPDATE, and a message per row was multiplied by every viewer.
const QUEUE_TRIGGERS = [
  ["insert", "INSERT", "NEW TABLE AS new_rows"],
  ["update", "UPDATE", "OLD TABLE AS old_rows NEW TABLE AS new_rows"],
  ["delete", "DELETE", "OLD TABLE AS old_rows"],
];

const runChangeFunction = (payload) => `
  CREATE OR REPLACE FUNCTION public.broadcast_run_change()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = ''
  AS $$
  DECLARE
    v_row jsonb;
    v_run_id text;
    v_payload jsonb;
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

    v_payload := jsonb_build_object('table', TG_TABLE_NAME, 'id', v_row ->> 'id');
    ${payload}

    BEGIN
      PERFORM realtime.send(v_payload, 'changed', 'run:' || v_run_id, false);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'broadcast_run_change failed: %', SQLERRM;
    END;

    RETURN NULL;
  END;
  $$
`;

const FLAG_SCORE_ONLY_CHANGE = `
    IF TG_TABLE_NAME = 'games' AND TG_OP = 'UPDATE'
      AND (to_jsonb(OLD) -> 'score_a' <> to_jsonb(NEW) -> 'score_a'
        OR to_jsonb(OLD) -> 'score_b' <> to_jsonb(NEW) -> 'score_b')
      AND to_jsonb(OLD) - ARRAY['score_a', 'score_b', 'updated_at']
        = to_jsonb(NEW) - ARRAY['score_a', 'score_b', 'updated_at']
    THEN
      v_payload := v_payload || '{"score": true}'::jsonb;
    END IF;
`;

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function up(pgm) {
  pgm.sql(runChangeFunction(FLAG_SCORE_ONLY_CHANGE));

  // plpgsql plans each branch only when it runs, so a branch may name a transition table that the
  // firing trigger does not have.
  pgm.sql(`
    CREATE FUNCTION public.broadcast_queue_change()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = ''
    AS $$
    DECLARE
      v_change record;
      v_runs uuid[];
      v_ids uuid[];
    BEGIN
      IF TG_OP = 'INSERT' THEN
        SELECT array_agg(n.run_id), array_agg(n.id) INTO v_runs, v_ids FROM new_rows n;
      ELSIF TG_OP = 'DELETE' THEN
        SELECT array_agg(o.run_id), array_agg(o.id) INTO v_runs, v_ids FROM old_rows o;
      ELSE
        SELECT array_agg(n.run_id), array_agg(n.id) INTO v_runs, v_ids
        FROM new_rows n
        JOIN old_rows o ON o.id = n.id
        WHERE to_jsonb(o) <> to_jsonb(n);
      END IF;

      FOR v_change IN
        SELECT c.run_id, min(c.id::text) AS id, count(*) AS total
        FROM unnest(v_runs, v_ids) AS c(run_id, id)
        GROUP BY c.run_id
      LOOP
        BEGIN
          PERFORM realtime.send(
            CASE WHEN v_change.total = 1
              THEN jsonb_build_object('table', 'queue_entries', 'id', v_change.id)
              ELSE jsonb_build_object('table', 'queue_entries')
            END,
            'changed',
            'run:' || v_change.run_id::text,
            false
          );
        EXCEPTION WHEN OTHERS THEN
          RAISE WARNING 'broadcast_queue_change failed: %', SQLERRM;
        END;
      END LOOP;

      RETURN NULL;
    END;
    $$
  `);
  pgm.sql("REVOKE ALL ON FUNCTION public.broadcast_queue_change() FROM PUBLIC, anon, authenticated");

  pgm.sql("DROP TRIGGER IF EXISTS trg_broadcast_queue_entries ON public.queue_entries");
  // Postgres does not allow transition tables on a trigger with more than one event.
  for (const [name, event, tables] of QUEUE_TRIGGERS) {
    pgm.sql(`
      CREATE TRIGGER trg_broadcast_queue_entries_${name}
      AFTER ${event} ON public.queue_entries
      REFERENCING ${tables}
      FOR EACH STATEMENT EXECUTE FUNCTION public.broadcast_queue_change()
    `);
  }
}

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function down(pgm) {
  for (const [name] of QUEUE_TRIGGERS) {
    pgm.sql(`DROP TRIGGER IF EXISTS trg_broadcast_queue_entries_${name} ON public.queue_entries`);
  }
  pgm.sql("DROP FUNCTION IF EXISTS public.broadcast_queue_change()");
  pgm.sql(runChangeFunction(""));
  pgm.sql(`
    CREATE TRIGGER trg_broadcast_queue_entries
    AFTER INSERT OR UPDATE OR DELETE ON public.queue_entries
    FOR EACH ROW EXECUTE FUNCTION public.broadcast_run_change()
  `);
}
