import "server-only";
import { env } from "@/lib/env";
import { clientIp } from "@/lib/client-ip";

type ForwardedAuth = { key: string; global?: { headers: Record<string, string> } };

// Auth calls leave from our server, so without this Supabase counts every visitor as one address
// and a busy minute locks everybody out. It only trusts the header from a secret key, and only with
// Authentication > Rate Limits > "Enable IP address forwarding" switched on.
// A client built with this key must be used for auth only: with no session it would bypass RLS.
export function forwardedAuth(headers: Pick<Headers, "get">): ForwardedAuth {
  const secret = env.SUPABASE_SECRET_KEY;
  const ip = clientIp(headers);
  if (!secret || ip === "unknown") return { key: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
  return { key: secret, global: { headers: { "sb-forwarded-for": ip } } };
}
