import { readJson } from "@/lib/api/request";
import { decisionTokenQuerySchema, revokeHostRequestSchema } from "@/validators";
import { verifyDecisionToken } from "@/lib/host-request-token";
import { getDecisionPreview, revokeHostRequest } from "@/services/host-request.service";
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/rate-limit";

const invalidToken = () => apiError("INVALID_TOKEN", "This link is invalid or has expired", 401);

export async function GET(req: Request) {
  const limited = await rateLimit(req, "token");
  if (limited) return limited;

  const parsed = decisionTokenQuerySchema.safeParse({
    token: new URL(req.url).searchParams.get("token"),
  });
  if (!parsed.success) return invalidToken();

  const requestId = verifyDecisionToken(parsed.data.token);
  if (!requestId) return invalidToken();

  try {
    const preview = await getDecisionPreview(requestId);
    return apiSuccess(preview);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function POST(req: Request) {
  try {
    const limited = await rateLimit(req, "token");
    if (limited) return limited;

    const body = await readJson(req);
    const parsed = revokeHostRequestSchema.safeParse(body);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Invalid request";
      return apiError("VALIDATION", message, 400);
    }

    const requestId = verifyDecisionToken(parsed.data.token);
    if (!requestId) return invalidToken();

    const result = await revokeHostRequest(requestId);
    return apiSuccess(result);
  } catch (e) {
    return handleApiError(e);
  }
}
