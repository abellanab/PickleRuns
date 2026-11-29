import { NextRequest } from "next/server";
import { getRunByCode } from "@/services/run.service";
import { apiSuccess, apiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";

// GET /api/runs/[code] — fetch run by session code
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const limited = await rateLimit(req, "runLookup");
  if (limited) return limited;

  const { code } = await params;
  const run = await getRunByCode(code);

  if (!run) {
    return apiError("NOT_FOUND", "Run not found", 404);
  }

  return apiSuccess(run);
}
