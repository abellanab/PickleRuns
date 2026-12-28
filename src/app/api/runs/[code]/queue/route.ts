import { NextRequest } from "next/server";
import { joinRunSchema } from "@/validators";
import { getRunByCode, assertRunModeAllows } from "@/services/run.service";
import { joinQueue, joinQueueAsHost, getQueueForRun, toPublicEntry } from "@/services/queue.service";
import { createClient } from "@/lib/supabase/server";
import { readJson } from "@/lib/api/request";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";

// GET  /api/runs/[code]/queue — fetch all queue entries
// POST /api/runs/[code]/queue — join queue (guest or authenticated)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
): Promise<Response> {
  try {
    const { code } = await params;

    const run = await getRunByCode(code);
    if (!run) {
      return apiError("NOT_FOUND", "Run not found", 404);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const queue = await getQueueForRun(run.id, user?.id === run.hostId);
    return apiSuccess(queue);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await params;
    const result = joinRunSchema.safeParse(await readJson(req));
    if (!result.success) {
      const details = result.error.flatten();
      return apiError("VALIDATION", details.fieldErrors.displayName?.[0] ?? "Invalid request payload", 400, details);
    }

    const run = await getRunByCode(code);
    if (!run) {
      return apiError("NOT_FOUND", "Run not found", 404);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const userId = user?.id ?? null;

    // host_add / host_self are host-only; host_add players are guests (no user link)
    const { mode, displayName } = result.data;
    if ((mode === "host_add" || mode === "host_self") && userId !== run.hostId) {
      return apiError("FORBIDDEN", "Only the host can add players", 403);
    }

    if (mode === "self_join") {
      assertRunModeAllows(run, "queue");
    }

    const { entry, position } =
      mode === "host_self"
        ? await joinQueueAsHost(run.id, run.hostId, displayName)
        : await joinQueue(run.id, displayName, mode === "host_add" ? null : userId);

    return apiSuccess({ ...toPublicEntry(entry), position }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
