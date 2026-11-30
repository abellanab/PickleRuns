import { z } from "zod";

export const scorePointSchema = z.object({
  queueEntryId: z.string().uuid(),
});

export type ScorePointInput = z.infer<typeof scorePointSchema>;

export const scoreSidePointSchema = z.object({
  team: z.enum(["team_a", "team_b"]),
});

export type ScoreSidePointInput = z.infer<typeof scoreSidePointSchema>;
