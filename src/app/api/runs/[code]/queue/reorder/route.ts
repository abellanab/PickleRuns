import { NextRequest } from "next/server";
import { reorderQueueSchema } from "@/validators";
import { getRunByCode } from "@/services/run.service";
import { reorderQueue } from "@/services/queue.service";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";

// PATCH /api/runs/[code]/queue/reorder
// Body { entryIds } — the full waiting order, front first. Host only.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
): Promise<Response> {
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

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return apiError("VALIDATION", "Invalid JSON body", 400);
  }
  const result = reorderQueueSchema.safeParse(json);
  if (!result.success) {
    return apiError("VALIDATION", "Invalid request payload", 400, result.error.flatten());
  }

  try {
    return apiSuccess({ entryIds: await reorderQueue(run.id, result.data.entryIds) });
  } catch (err) {
    return handleApiError(err);
  }
}
