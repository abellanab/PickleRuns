import { NextRequest } from "next/server";
import { getRunByCode, toRunView } from "@/services/run.service";
import { createClient } from "@/lib/supabase/server";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";

// GET /api/runs/[code] — fetch run by session code
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    const limited = await rateLimit(req, "runLookup");
    if (limited) return limited;

    const { code } = await params;
    const run = await getRunByCode(code);

    if (!run) {
      return apiError("NOT_FOUND", "Run not found", 404);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return apiSuccess(toRunView(run, user?.id ?? null));
  } catch (err) {
    return handleApiError(err);
  }
}
