import { NextRequest } from "next/server";
import { getRunByCode } from "@/services/run.service";
import { GameNotFoundError, getGameWithDetails, endGame } from "@/services/game.service";
import { endGameSchema } from "@/validators";
import { createClient } from "@/lib/supabase/server";
import { isUuid, readJson } from "@/lib/api/request";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string; gameId: string }> },
): Promise<Response> {
  try {
    const { code, gameId } = await params;
    const run = await getRunByCode(code);
    if (!run) return apiError("NOT_FOUND", "Run not found", 404);

    const details = isUuid(gameId) ? await getGameWithDetails(gameId) : null;
    if (!details || details.game.runId !== run.id) {
      return apiError("NOT_FOUND", "Game not found", 404);
    }

    return apiSuccess(details);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ code: string; gameId: string }> },
): Promise<Response> {
  try {
    const { code, gameId } = await params;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const userId = user?.id ?? null;
    if (!userId) return apiError("UNAUTHORIZED", "Unauthorized", 401);

    const run = await getRunByCode(code);
    if (!run) return apiError("NOT_FOUND", "Run not found", 404);
    if (run.hostId !== userId) return apiError("FORBIDDEN", "Forbidden", 403);

    if (!isUuid(gameId)) throw new GameNotFoundError();
    const result = endGameSchema.safeParse(await readJson(req, { allowEmpty: true }));
    if (!result.success) {
      return apiError("VALIDATION", "Invalid request payload", 400, result.error.flatten());
    }

    const game = await endGame(gameId, run.id, result.data.winner);
    return apiSuccess(game);
  } catch (err) {
    return handleApiError(err);
  }
}
