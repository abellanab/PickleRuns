import type { NextResponse } from "next/server";
import { apiError, apiSuccess } from "@/lib/api/response";
import { checkDatabase } from "@/services/health.service";
import type { ApiResponse } from "@/types/api";

// No request access here, so state it explicitly: a health check must never be prerendered or cached.
export const dynamic = "force-dynamic";

function noStore<T>(res: NextResponse<ApiResponse<T>>): NextResponse<ApiResponse<T>> {
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function GET() {
  const dbUp = await checkDatabase();
  if (!dbUp) {
    return noStore(apiError("UNHEALTHY", "Database unreachable", 503));
  }

  const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "dev";
  return noStore(apiSuccess({ status: "ok", db: "up", version }));
}
