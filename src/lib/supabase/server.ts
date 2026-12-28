import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { env } from "@/lib/env";
import { forwardedAuth } from "@/lib/supabase/forwarded-auth";

type CookieToSet = { name: string; value: string; options: CookieOptions };

async function cookieMethods() {
  const cookieStore = await cookies();
  return {
    getAll() {
      return cookieStore.getAll();
    },
    setAll(cookiesToSet: CookieToSet[]) {
      try {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      } catch {
        // The `setAll` method was called from a Server Component.
        // This can be ignored if you have proxy refreshing
        // user sessions.
      }
    },
  };
}

/**
 * Especially important if using Fluid compute: Don't put this client in a
 * global variable. Always create a new client within each function when using
 * it.
 */
export async function createClient() {
  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { cookies: await cookieMethods() },
  );
}

// For sign-in, sign-up and email-link calls. Returns only `auth`, because the key behind it may be
// the secret key and must never reach a data query.
export async function createAuthClient() {
  const { key, global } = forwardedAuth(await headers());
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, key, {
    cookies: await cookieMethods(),
    ...(global ? { global } : {}),
  }).auth;
}
