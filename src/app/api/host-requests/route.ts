import { readJson } from "@/lib/api/request";
import { createClient } from "@/lib/supabase/server";
import { createHostRequest } from "@/services/host-request.service";
import { createHostRequestSchema } from "@/validators";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return apiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const limited = await rateLimit(req, "hostRequest", { userId: user.id });
    if (limited) return limited;

    const body = await readJson(req);
    const parsed = createHostRequestSchema.safeParse(body);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Invalid request";
      return apiError("VALIDATION", message, 400);
    }

    const created = await createHostRequest(
      user.id,
      parsed.data.displayName,
      user.email ?? null,
    );
    return apiSuccess(created, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
