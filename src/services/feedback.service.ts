import { db } from "@/db";
import { feedback } from "@/db/schema";
import { sendFeedbackEmail } from "@/services/email.service";
import type { Feedback } from "@/types/db";

export interface FeedbackDetails {
  userId: string | null;
  kind: Feedback["kind"];
  message: string;
  contactEmail: string | null;
  page: string | null;
}

export async function createFeedback(details: FeedbackDetails): Promise<{ id: string }> {
  const { userId, kind, message, contactEmail, page } = details;
  const [row] = await db
    .insert(feedback)
    .values({ userId, kind, message, contactEmail, page })
    .returning({ id: feedback.id });
  return row;
}

export async function notifyOwnerOfFeedback(details: FeedbackDetails): Promise<void> {
  const { userId, kind, message, contactEmail, page } = details;
  try {
    await sendFeedbackEmail({ kind, message, contactEmail, page, signedIn: userId !== null });
  } catch (err) {
    console.error("Feedback notification failed", err);
  }
}
