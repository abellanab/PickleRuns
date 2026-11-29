import { z } from "zod";

export const createCourtSchema = z.object({
  color: z.enum(["#35f1e6", "#f135ef", "#9e35f1"]).nullable().optional(),
});

export type CreateCourtInput = z.infer<typeof createCourtSchema>;
