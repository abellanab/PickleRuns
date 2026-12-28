import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createRunSchema } from "@/validators";
import { createRun, getRunsForUser, getActiveRunByHostId, toRunView } from "@/services/run.service";
import { getHostStatus } from "@/services/host-request.service";
import { readJson } from "@/lib/api/request";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return apiError("UNAUTHORIZED", "Unauthorized", 401);
    }

    const userRuns = await getRunsForUser(user.id);
    return apiSuccess(userRuns.map((run) => toRunView(run, user.id)));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return apiError("UNAUTHORIZED", "Unauthorized", 401);
    }
    const limited = await rateLimit(req, "runCreate", { userId: user.id });
    if (limited) return limited;

    const status = await getHostStatus(user.id);
    if (status !== "approved") {
      return apiError("HOST_NOT_APPROVED", "Hosting requires an approved request", 403);
    }

    const existingRun = await getActiveRunByHostId(user.id);
    if (existingRun) {
      return apiError(
        "ACTIVE_RUN_EXISTS",
        "You already have an active run",
        409,
        { code: existingRun.sessionCode },
      );
    }

    const body: unknown = await readJson(req);
    const result = createRunSchema.safeParse(body);
    if (!result.success) {
      const details = result.error.flatten();
      return apiError("VALIDATION", details.fieldErrors.name?.[0] ?? "Invalid request payload", 400, details);
    }

    const run = await createRun({
      ...result.data,
      hostId: user.id,
    });
    return apiSuccess(toRunView(run, user.id), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
