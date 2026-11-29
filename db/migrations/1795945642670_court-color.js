/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
  pgm.sql(`
    ALTER TABLE public.courts ADD COLUMN color text;
    ALTER TABLE public.courts
      ADD CONSTRAINT courts_color_check
      CHECK (color IS NULL OR color IN ('#35f1e6', '#f135ef', '#9e35f1'));
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.sql(`
    ALTER TABLE public.courts DROP CONSTRAINT courts_color_check;
    ALTER TABLE public.courts DROP COLUMN color;
  `);
};
