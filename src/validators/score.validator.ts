import { z } from "zod";

// Chosen by the client per tap, so a retry of the same tap cannot score twice.
const eventId = z.string().uuid().optional();

export const scorePointSchema = z.object({
  eventId,
  queueEntryId: z.string().uuid(),
});

export type ScorePointInput = z.infer<typeof scorePointSchema>;

export const scoreSidePointSchema = z.object({
  eventId,
  team: z.enum(["team_a", "team_b"]),
});

export type ScoreSidePointInput = z.infer<typeof scoreSidePointSchema>;
