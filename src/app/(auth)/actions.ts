"use server";

import { createHash } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { forgotPasswordSchema, resetPasswordSchema } from "@/validators";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

function resolveOrigin(headerList: Pick<Headers, "get">): string {
  const forwardedHost = headerList.get("x-forwarded-host") ?? headerList.get("host");
  return (
    headerList.get("origin") ??
    (forwardedHost ? `${headerList.get("x-forwarded-proto") ?? "https"}://${forwardedHost}` : "")
  );
}

export async function signIn(
  _prevState: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const next = (formData.get("next") as string) || "/dashboard";

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { error: error.message };

  redirect(next);
}

export async function signUp(
  _prevState: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const displayName = (formData.get("displayName") as string).trim();
  const intent = formData.get("intent") as string | null;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { displayName, ...(intent === "host" ? { hostIntent: true } : {}) } },
  });

  if (error) return { error: error.message };

  // With email confirmation enabled Supabase returns no session — the user
  // must verify before signing in, so route them to the check-your-email screen.
  // The welcome email is sent on confirmation (auth callback), not here.
  if (!data.session) {
    redirect(`/signup/confirm?email=${encodeURIComponent(email)}`);
  }

  redirect(intent === "host" ? "/dashboard?intent=host" : "/dashboard");
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const rawNext = (formData.get("next") as string | null) ?? "";
  const intent = formData.get("intent") as string | null;

  let next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";
  if (intent === "host" && next === "/dashboard") next = "/dashboard?intent=host";

  const origin = resolveOrigin(await headers());

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/api/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });

  if (error || !data.url) redirect("/login?error=oauth_start_failed");

  redirect(data.url);
}

export async function requestPasswordReset(
  _prevState: { error: string } | { sent: true } | null,
  formData: FormData
): Promise<{ error: string } | { sent: true }> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "Enter a valid email address." };
  const { email } = parsed.data;

  const headerList = await headers();
  const tooMany = { error: "Too many attempts. Please try again later." };
  if (await rateLimit({ headers: headerList }, "passwordReset")) return tooMany;
  // Hashed so raw addresses never become Redis keys.
  const emailKey = `email:${createHash("sha256").update(email).digest("hex")}`;
  if (await rateLimit({ headers: headerList }, "passwordReset", { key: emailKey })) return tooMany;

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${resolveOrigin(headerList)}/api/auth/callback?next=${encodeURIComponent("/reset-password")}`,
  });
  // Outcome is never surfaced: an unknown address and a delivered link must look identical.
  if (error) console.error("Password reset request failed", error.message);

  return { sent: true };
}

export async function updatePassword(
  _prevState: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors;
    return {
      error: fields.confirmPassword?.[0] ?? "Password must be at least 8 characters.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "This link has expired. Request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };

  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
