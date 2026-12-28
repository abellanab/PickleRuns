import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { isUuid } from "@/lib/api/request";

export const guestCookieOptions = (req: NextRequest) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: req.nextUrl.protocol === "https:",
  path: "/api/runs",
});

// A short-lived browser key, never an IP address. It grants no account or host access.
export function guestBrowser(req: NextRequest) {
  const cookieName = "pr-guest";
  const cookie = req.cookies.get(cookieName)?.value;
  const key = cookie && isUuid(cookie) ? cookie : crypto.randomUUID();
  return {
    key,
    remember<T extends NextResponse>(response: T): T {
      if (cookie !== key) {
        response.cookies.set(cookieName, key, { ...guestCookieOptions(req), maxAge: 24 * 60 * 60 });
      }
      return response;
    },
  };
}
