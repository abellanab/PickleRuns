import { z } from "zod";
import { nameText } from "@/validators/text";

export const createHostRequestSchema = z.object({
  displayName: nameText(50),
});

export type CreateHostRequestInput = z.infer<typeof createHostRequestSchema>;

export const decisionTokenQuerySchema = z.object({
  token: z.string().min(1).max(1024),
});

export const revokeHostRequestSchema = z.object({
  token: z.string().min(1).max(1024),
});

export type RevokeHostRequestInput = z.infer<typeof revokeHostRequestSchema>;
