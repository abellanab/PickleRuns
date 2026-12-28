import { z } from "zod";
import { hasNoNul, titleText, NUL_MESSAGE } from "@/validators/text";

const courtColorSchema = z.enum(["#35f1e6", "#f135ef", "#9e35f1"]).nullable();

export const createRunSchema = z.object({
  name: titleText(100),
  location: z.string().trim().max(100).refine(hasNoNul, NUL_MESSAGE).optional(),
  runMode: z.enum(["score_only", "queue_only", "score_and_queue"]),
  rotationStyle: z.enum(["winner_stays", "rotate_all"]).default("rotate_all"),
  courtCount: z.number().int().min(1).max(8).default(1),
  scoreGoal: z.union([z.literal(11), z.literal(15)]).default(11),
  winByTwo: z.boolean().default(false),
  sessionCode: z.string().regex(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/),
  courtColors: z.array(courtColorSchema).max(8).optional(),
}).refine((v) => !v.courtColors || v.courtColors.length <= v.courtCount, {
  path: ["courtColors"],
  message: "courtColors cannot exceed courtCount",
});

export type CreateRunInput = z.infer<typeof createRunSchema>;
