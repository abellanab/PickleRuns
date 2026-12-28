import { NextRequest } from "next/server";
import { getRunByCode } from "@/services/run.service";
import { getCourtsOverview, createCourt } from "@/services/court.service";
import { createCourtSchema } from "@/validators";
import { createClient } from "@/lib/supabase/server";
import { readJson } from "@/lib/api/request";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
): Promise<Response> {
  try {
    const { code } = await params;
    const run = await getRunByCode(code);
    if (!run) return apiError("NOT_FOUND", "Run not found", 404);

    return apiSuccess(await getCourtsOverview(run.id));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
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

    const run = await getRunByCode(code);
    if (!run) return apiError("NOT_FOUND", "Run not found", 404);
    if (run.hostId !== userId) return apiError("FORBIDDEN", "Forbidden", 403);

    const parsed = createCourtSchema.safeParse(await readJson(req, { allowEmpty: true }));
    if (!parsed.success) return apiError("VALIDATION", "Invalid court color", 400);

    return apiSuccess(await createCourt(run.id, parsed.data.color ?? null), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
