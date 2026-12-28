/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE public.feedback (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
      kind text NOT NULL,
      message text NOT NULL,
      contact_email text,
      page text,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT feedback_kind_check CHECK (kind IN ('bug', 'idea', 'other')),
      CONSTRAINT feedback_message_length_check CHECK (char_length(message) BETWEEN 1 AND 2000)
    )
  `);

  pgm.sql("CREATE INDEX idx_feedback_created_at ON public.feedback (created_at DESC)");

  // RLS on with no policies: Drizzle connects as the BYPASSRLS postgres role and
  // reaches the table, while anon/authenticated are denied by default.
  pgm.sql("ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY");
}

/** @param {import('node-pg-migrate').MigrationBuilder} pgm */
export async function down(pgm) {
  pgm.sql("DROP TABLE IF EXISTS public.feedback");
}
