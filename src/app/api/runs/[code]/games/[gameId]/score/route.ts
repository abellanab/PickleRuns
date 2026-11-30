import { NextRequest } from "next/server";
import { getRunByCode, assertRunModeAllows } from "@/services/run.service";
import { recordScore, undoLastScore } from "@/services/game.service";
import { scorePointSchema, scoreSidePointSchema } from "@/validators";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; gameId: string }> },
): Promise<Response> {
  const { code, gameId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id ?? null;
  if (!userId) return apiError("UNAUTHORIZED", "Unauthorized", 401);
  const limited = await rateLimit(req, "score", { userId });
  if (limited) return limited;

  const run = await getRunByCode(code);
  if (!run) return apiError("NOT_FOUND", "Run not found", 404);
  if (run.hostId !== userId) return apiError("FORBIDDEN", "Forbidden", 403);

  const body: unknown = await req.json();
  const result =
    run.runMode === "score_only" ? scoreSidePointSchema.safeParse(body) : scorePointSchema.safeParse(body);
  if (!result.success) return apiError("VALIDATION", "Invalid request payload", 400, result.error.flatten());

  try {
    assertRunModeAllows(run, "score");
    const { event, game } = await recordScore(gameId, run.id, result.data);
    return apiSuccess({ event, game }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; gameId: string }> },
): Promise<Response> {
  const { code, gameId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id ?? null;
  if (!userId) return apiError("UNAUTHORIZED", "Unauthorized", 401);
  const limited = await rateLimit(req, "score", { userId });
  if (limited) return limited;

  const run = await getRunByCode(code);
  if (!run) return apiError("NOT_FOUND", "Run not found", 404);
  if (run.hostId !== userId) return apiError("FORBIDDEN", "Forbidden", 403);

  try {
    assertRunModeAllows(run, "score");
    const result = await undoLastScore(gameId, run.id);
    if (!result) return apiError("NO_SCORE_TO_UNDO", "No score to undo", 422);
    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
