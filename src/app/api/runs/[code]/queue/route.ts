import { NextRequest } from "next/server";
import { joinRunSchema } from "@/validators";
import { getRunByCode, assertRunModeAllows } from "@/services/run.service";
import { joinQueue, joinQueueAsHost, getQueueForRun, toPublicEntry } from "@/services/queue.service";
import { createClient } from "@/lib/supabase/server";
import { guestBrowser, guestCookieOptions } from "@/lib/guest-browser";
import { rateLimit } from "@/lib/rate-limit";
import { normalizeRunCode } from "@/lib/utils";
import { isUuid, readJson } from "@/lib/api/request";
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
  const browser = guestBrowser(req);
  try {
    const { code } = await params;
    const body = await readJson(req);
    const requestedMode = body && typeof body === "object" && "mode" in body ? body.mode : undefined;
    if (requestedMode !== "host_add" && requestedMode !== "host_self") {
      const limited = await rateLimit(req, "guestJoin", { key: browser.key, scope: normalizeRunCode(code) });
      if (limited) return browser.remember(limited);
    }

    const result = joinRunSchema.safeParse(body);
    if (!result.success) {
      const details = result.error.flatten();
      const message = details.fieldErrors.displayName?.[0] ?? "Invalid request payload";
      return browser.remember(apiError("VALIDATION", message, 400, details));
    }

    const run = await getRunByCode(code);
    if (!run) {
      return browser.remember(apiError("NOT_FOUND", "Run not found", 404));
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

    // This cookie recalls a public place in the queue. It never grants permission
    // to change a player, manage a run, or see private fields.
    const cookieName = `pr-entry-${run.id}`;
    const cookie = req.cookies.get(cookieName)?.value;
    const previous = mode === "self_join" && cookie && isUuid(cookie) ? cookie : undefined;
    const joined = mode === "host_self"
      ? await joinQueueAsHost(run.id, run.hostId, displayName)
      : await joinQueue(run.id, displayName, mode === "host_add" ? null : userId, previous);

    const response = apiSuccess(toPublicEntry(joined.entry), "resumed" in joined ? 200 : 201);
    if (mode === "self_join") {
      response.cookies.set(cookieName, joined.entry.id, {
        ...guestCookieOptions(req),
        maxAge: 7 * 24 * 60 * 60,
      });
    }
    return mode === "self_join" ? browser.remember(response) : response;
  } catch (err) {
    return browser.remember(handleApiError(err));
  }
}
