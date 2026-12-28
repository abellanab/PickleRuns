import { NextRequest } from "next/server";
import { getRunByCode, toRunView } from "@/services/run.service";
import { createClient } from "@/lib/supabase/server";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { isUuid } from "@/lib/api/request";
import { guestBrowser } from "@/lib/guest-browser";
import { rateLimit } from "@/lib/rate-limit";

// GET /api/runs/[code] — fetch run by session code
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    // Only new code lookups count. Live refreshes already know both the code and UUID.
    const browser = guestBrowser(req);
    const knownId = req.nextUrl.searchParams.get("runId");
    if (knownId && !isUuid(knownId)) return apiError("NOT_FOUND", "Run not found", 404);
    if (!knownId) {
      const limited = await rateLimit(req, "runLookup", { key: browser.key });
      if (limited) return browser.remember(limited);
    }

    const { code } = await params;
    const run = await getRunByCode(code);

    if (!run || (knownId && knownId !== run.id)) {
      return browser.remember(apiError("NOT_FOUND", "Run not found", 404));
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return browser.remember(apiSuccess(toRunView(run, user?.id ?? null)));
  } catch (err) {
    return handleApiError(err);
  }
}
