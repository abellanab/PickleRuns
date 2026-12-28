import { NextRequest } from "next/server";
import { reorderQueueSchema } from "@/validators";
import { getRunByCode } from "@/services/run.service";
import { reorderQueue } from "@/services/queue.service";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { readJson } from "@/lib/api/request";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";

// PATCH /api/runs/[code]/queue/reorder
// Body { entryIds } — the full waiting order, front first. Host only.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
): Promise<Response> {
  try {
    const { code } = await params;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const userId = user?.id ?? null;
    if (!userId) return apiError("UNAUTHORIZED", "Unauthorized", 401);
    const limited = await rateLimit(req, "queueReorder", { userId });
    if (limited) return limited;

    const run = await getRunByCode(code);
    if (!run) return apiError("NOT_FOUND", "Run not found", 404);
    if (run.hostId !== userId) return apiError("FORBIDDEN", "Forbidden", 403);

    const result = reorderQueueSchema.safeParse(await readJson(req));
    if (!result.success) {
      return apiError("VALIDATION", "Invalid request payload", 400, result.error.flatten());
    }

    return apiSuccess({ entryIds: await reorderQueue(run.id, result.data.entryIds) });
  } catch (err) {
    return handleApiError(err);
  }
}
