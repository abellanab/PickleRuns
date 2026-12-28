import { z } from "zod";
import { hasNoNul } from "@/validators/text";

export const inviteTokenSchema = z.string().min(1).refine(hasNoNul);

export type InviteTokenInput = z.infer<typeof inviteTokenSchema>;
