import { z } from "zod";
import { toFeedbackPage } from "@/lib/feedback-page";
import { hasNoNul, NUL_MESSAGE } from "@/validators/text";

export const createFeedbackSchema = z.object({
  kind: z.enum(["bug", "idea", "other"]),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(2000, "Message must be 2000 characters or fewer")
    .refine(hasNoNul, NUL_MESSAGE),
  contactEmail: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(254, "Enter a valid email address")
    .optional(),
  page: z
    .string()
    .max(2048)
    .transform((path) => (path.startsWith("/") && hasNoNul(path) ? toFeedbackPage(path) : undefined))
    .optional(),
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;
