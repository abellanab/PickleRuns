/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.rotate_queue_on_game_complete()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $$
    DECLARE
      v_run_mode       run_mode;
      v_rotation_style rotation_style;
      v_max_pos        integer;
    BEGIN
      IF NEW.status <> 'completed' OR OLD.status = 'completed' THEN
        RETURN NEW;
      END IF;

      SELECT run_mode, rotation_style INTO v_run_mode, v_rotation_style
      FROM public.runs WHERE id = NEW.run_id;

      IF v_run_mode = 'score_only' THEN
        RETURN NEW;
      END IF;

      PERFORM pg_advisory_xact_lock(hashtext(NEW.run_id::text), 2);

      SELECT COALESCE(MAX(position), 0) INTO v_max_pos
      FROM public.queue_entries
      WHERE run_id = NEW.run_id AND status <> 'removed';

      IF v_rotation_style = 'rotate_all' AND NEW.winner IS NOT NULL THEN
        -- Stacking: winners go to the bottom of the winners stack (just below the
        -- last waiting player who has not lost their latest game), losers to the
        -- very bottom. Existing position values are reused, so entries on other
        -- courts and any gaps keep their positions.
        WITH rotated AS (
          SELECT gp.queue_entry_id AS id,
                 (gp.team::text = NEW.winner::text) AS is_winner,
                 qe.position AS pos
          FROM public.game_players gp
          JOIN public.queue_entries qe ON qe.id = gp.queue_entry_id
          WHERE gp.game_id = NEW.id
            AND qe.status <> 'removed'
        ),
        waiting AS (
          SELECT qe.id, qe.position AS pos
          FROM public.queue_entries qe
          WHERE qe.run_id = NEW.run_id
            AND qe.status <> 'removed'
            AND qe.id NOT IN (SELECT id FROM rotated)
            AND NOT EXISTS (
              SELECT 1
              FROM public.game_players gp2
              JOIN public.games g2 ON g2.id = gp2.game_id
              WHERE gp2.queue_entry_id = qe.id
                AND g2.run_id = NEW.run_id
                AND g2.id <> NEW.id
                AND g2.status IN ('pending', 'active')
            )
        ),
        last_game AS (
          SELECT DISTINCT ON (gp.queue_entry_id)
                 gp.queue_entry_id AS id,
                 (g.winner IS NOT NULL AND gp.team::text <> g.winner::text) AS lost
          FROM public.game_players gp
          JOIN public.games g ON g.id = gp.game_id
          WHERE g.run_id = NEW.run_id
            AND g.status = 'completed'
            AND g.id <> NEW.id
            AND gp.queue_entry_id IN (SELECT id FROM waiting)
          ORDER BY gp.queue_entry_id,
                   COALESCE(g.ended_at, g.created_at) DESC,
                   g.game_number DESC
        ),
        classed AS (
          SELECT w.id, w.pos, COALESCE(l.lost, FALSE) AS lost
          FROM waiting w
          LEFT JOIN last_game l ON l.id = w.id
        ),
        boundary AS (
          SELECT MAX(pos) AS b FROM classed WHERE NOT lost
        ),
        segmented AS (
          SELECT c.id,
                 CASE WHEN bd.b IS NOT NULL AND c.pos <= bd.b THEN 1 ELSE 3 END AS seg,
                 c.pos
          FROM classed c
          CROSS JOIN boundary bd
          UNION ALL
          SELECT r.id, CASE WHEN r.is_winner THEN 2 ELSE 4 END AS seg, r.pos
          FROM rotated r
        ),
        ordered AS (
          SELECT id, ROW_NUMBER() OVER (ORDER BY seg, pos, id) AS rn
          FROM segmented
        ),
        slots AS (
          SELECT pos, ROW_NUMBER() OVER (ORDER BY pos) AS rn
          FROM (
            SELECT pos FROM waiting
            UNION ALL
            SELECT pos FROM rotated
          ) p
        )
        UPDATE public.queue_entries qe
        SET position = s.pos, updated_at = NOW()
        FROM ordered o
        JOIN slots s ON s.rn = o.rn
        WHERE qe.id = o.id;
      ELSE
        WITH to_rotate AS (
          SELECT gp.queue_entry_id, gp.team, qe.position AS old_pos
          FROM public.game_players gp
          JOIN public.queue_entries qe ON qe.id = gp.queue_entry_id
          WHERE gp.game_id = NEW.id
            AND qe.status <> 'removed'
            AND (
              NEW.winner IS NULL
              OR v_rotation_style = 'rotate_all'
              OR (v_rotation_style = 'winner_stays' AND gp.team::text <> NEW.winner::text)
            )
        ),
        ranked AS (
          SELECT queue_entry_id,
                 v_max_pos + ROW_NUMBER() OVER (
                   ORDER BY
                     CASE
                       WHEN NEW.winner IS NOT NULL AND v_rotation_style = 'rotate_all'
                         THEN (team::text <> NEW.winner::text)
                       ELSE FALSE
                     END ASC,
                     old_pos ASC
                 ) AS new_pos
          FROM to_rotate
        )
        UPDATE public.queue_entries qe
        SET position = ranked.new_pos, updated_at = NOW()
        FROM ranked
        WHERE qe.id = ranked.queue_entry_id;
      END IF;

      RETURN NEW;
    END;
    $$;
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  pgm.sql(`
    CREATE OR REPLACE FUNCTION public.rotate_queue_on_game_complete()
    RETURNS TRIGGER
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $$
    DECLARE
      v_run_mode       run_mode;
      v_rotation_style rotation_style;
      v_max_pos        integer;
    BEGIN
      IF NEW.status <> 'completed' OR OLD.status = 'completed' THEN
        RETURN NEW;
      END IF;

      SELECT run_mode, rotation_style INTO v_run_mode, v_rotation_style
      FROM public.runs WHERE id = NEW.run_id;

      IF v_run_mode = 'score_only' THEN
        RETURN NEW;
      END IF;

      PERFORM pg_advisory_xact_lock(hashtext(NEW.run_id::text), 2);

      SELECT COALESCE(MAX(position), 0) INTO v_max_pos
      FROM public.queue_entries
      WHERE run_id = NEW.run_id AND status <> 'removed';

      WITH to_rotate AS (
        SELECT gp.queue_entry_id, gp.team, qe.position AS old_pos
        FROM public.game_players gp
        JOIN public.queue_entries qe ON qe.id = gp.queue_entry_id
        WHERE gp.game_id = NEW.id
          AND qe.status <> 'removed'
          AND (
            NEW.winner IS NULL
            OR v_rotation_style = 'rotate_all'
            OR (v_rotation_style = 'winner_stays' AND gp.team::text <> NEW.winner::text)
          )
      ),
      ranked AS (
        SELECT queue_entry_id,
               v_max_pos + ROW_NUMBER() OVER (
                 ORDER BY
                   CASE
                     WHEN NEW.winner IS NOT NULL AND v_rotation_style = 'rotate_all'
                       THEN (team::text <> NEW.winner::text)
                     ELSE FALSE
                   END ASC,
                   old_pos ASC
               ) AS new_pos
        FROM to_rotate
      )
      UPDATE public.queue_entries qe
      SET position = ranked.new_pos, updated_at = NOW()
      FROM ranked
      WHERE qe.id = ranked.queue_entry_id;

      RETURN NEW;
    END;
    $$;
  `);
};
