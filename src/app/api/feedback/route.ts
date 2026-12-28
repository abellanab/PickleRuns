import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  createFeedback,
  notifyOwnerOfFeedback,
  type FeedbackDetails,
} from "@/services/feedback.service";
import { createFeedbackSchema } from "@/validators";
import { readJson } from "@/lib/api/request";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request): Promise<Response> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const limited = await rateLimit(req, "feedback", { userId: user?.id });
    if (limited) return limited;

    const parsed = createFeedbackSchema.safeParse(await readJson(req));
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Invalid request";
      return apiError("VALIDATION", message, 400);
    }

    const { kind, message, contactEmail, page } = parsed.data;
    const details: FeedbackDetails = {
      userId: user?.id ?? null,
      kind,
      message,
      contactEmail: (user ? user.email : contactEmail) ?? null,
      page: page ?? null,
    };
    const created = await createFeedback(details);

    after(async () => {
      // One shared budget: the mail plan's daily quota also covers account emails.
      if (await rateLimit(req, "feedbackEmail", { key: "global" })) return;
      await notifyOwnerOfFeedback(details);
    });

    return apiSuccess(created, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
