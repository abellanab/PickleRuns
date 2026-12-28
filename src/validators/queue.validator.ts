import { z } from "zod";
import { nameText } from "@/validators/text";

export const joinRunSchema = z.object({
  displayName: nameText(50),
  mode: z.enum(["self_join", "host_add", "host_self"]).default("self_join"),
});

export type JoinRunInput = z.infer<typeof joinRunSchema>;

// PATCH schema for a queue entry — either a status change (reinstate / mark out
// / remove) or a paid toggle (host marking the court fee collected).
// .strict() on each member is load-bearing: the route discriminates on
// `"status" in data`, so a mixed `{ status, paid }` payload must be rejected (400)
// rather than silently matching the first member and dropping the other key.
export const queueEntryPatchSchema = z.union([
  z.object({ status: z.enum(["waiting", "marked_out", "removed"]) }).strict(),
  z.object({ paid: z.boolean() }).strict(),
]);

export type QueueEntryPatchInput = z.infer<typeof queueEntryPatchSchema>;

export const reorderQueueSchema = z
  .object({
    entryIds: z.array(z.string().uuid()).min(1).max(64),
  })
  .refine((v) => new Set(v.entryIds).size === v.entryIds.length, {
    message: "entryIds must be unique",
    path: ["entryIds"],
  });

export type ReorderQueueInput = z.infer<typeof reorderQueueSchema>;
