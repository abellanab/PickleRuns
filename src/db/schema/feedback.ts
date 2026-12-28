import { pgTable, uuid, text, timestamp, index } from "drizzle-orm/pg-core";
import { users } from "./users";

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Nullable — guests have no account
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    // CHECK constraints on kind and message length are set via SQL migration, not here
    kind: text("kind", { enum: ["bug", "idea", "other"] }).notNull(),
    message: text("message").notNull(),
    contactEmail: text("contact_email"),
    page: text("page"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_feedback_created_at").on(t.createdAt.desc()),
  ],
);
