import { z } from "zod";
import { nameText } from "@/validators/text";

export const updateProfileSchema = z.object({
  displayName: nameText(50),
});

export const deleteAccountSchema = z.object({
  confirm: z.literal("DELETE"),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;
