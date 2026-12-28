"use server";

import { createHash } from "node:crypto";
import type { AuthError } from "@supabase/supabase-js";
import { createAuthClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { authErrorMessage, isOperatorAuthError } from "@/lib/auth-errors";
import { safeNextPath } from "@/lib/safe-next";
import { forgotPasswordSchema, resetPasswordSchema } from "@/validators";
import { nameText } from "@/validators/text";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

function resolveOrigin(headerList: Pick<Headers, "get">): string {
  const forwardedHost = headerList.get("x-forwarded-host") ?? headerList.get("host");
  return (
    headerList.get("origin") ??
    (forwardedHost ? `${headerList.get("x-forwarded-proto") ?? "https"}://${forwardedHost}` : "")
  );
}

// Hashed so raw addresses never become Redis keys.
function emailKey(email: string): string {
  return `email:${createHash("sha256").update(email).digest("hex")}`;
}

export type AuthFormState = {
  error: string;
  // React clears a form after its action runs, so the typed values travel back with the error.
  email: string;
  displayName?: string;
  unconfirmed?: boolean;
} | null;

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function describeAuthError(step: string, error: AuthError): string {
  if (isOperatorAuthError(error)) console.error(`${step} failed`, error.code ?? error.status);
  return authErrorMessage(error);
}

export async function signIn(_prevState: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const auth = await createAuthClient();
  const email = field(formData, "email").trim();

  const { error } = await auth.signInWithPassword({ email, password: field(formData, "password") });
  if (error) {
    return {
      error: describeAuthError("Sign in", error),
      email,
      unconfirmed: error.code === "email_not_confirmed",
    };
  }

  redirect(safeNextPath(field(formData, "next")));
}

const signupName = nameText(32);

export async function signUp(_prevState: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = field(formData, "email").trim();
  const rawName = field(formData, "displayName").trim();
  const parsed = signupName.safeParse(rawName);
  if (!parsed.success) return { error: parsed.error.issues[0].message, email, displayName: rawName };
  const displayName = parsed.data;
  const intent = field(formData, "intent");

  const auth = await createAuthClient();
  const { data, error } = await auth.signUp({
    email,
    password: field(formData, "password"),
    options: { data: { displayName, ...(intent === "host" ? { hostIntent: true } : {}) } },
  });
  if (error) return { error: describeAuthError("Sign up", error), email, displayName };

  // With email confirmation enabled Supabase returns no session — the user
  // must verify before signing in, so route them to the check-your-email screen.
  // The welcome email is sent on confirmation (auth callback), not here.
  if (!data.session) {
    redirect(`/signup/confirm?email=${encodeURIComponent(email)}`);
  }

  redirect(intent === "host" ? "/dashboard?intent=host" : "/dashboard");
}

export async function resendConfirmation(
  _prevState: { error: string } | { sent: true } | null,
  formData: FormData,
): Promise<{ error: string } | { sent: true }> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "Enter a valid email address." };
  const { email } = parsed.data;

  const headerList = await headers();
  const tooMany = { error: "Too many attempts. Please try again later." };
  if (await rateLimit({ headers: headerList }, "confirmResend", { key: emailKey(email) })) return tooMany;

  const auth = await createAuthClient();
  const { error } = await auth.resend({ type: "signup", email });
  if (error && isOperatorAuthError(error)) return { error: describeAuthError("Resend confirmation", error) };
  // Anything else is not surfaced: it would reveal whether the address has an account.
  if (error) console.error("Resend confirmation failed", error.code);
  return { sent: true };
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const intent = field(formData, "intent");

  let next = safeNextPath(field(formData, "next"));
  if (intent === "host" && next === "/dashboard") next = "/dashboard?intent=host";

  const origin = resolveOrigin(await headers());

  const auth = await createAuthClient();
  const { data, error } = await auth.signInWithOAuth({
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
  if (await rateLimit({ headers: headerList }, "passwordReset", { key: emailKey(email) })) return tooMany;

  const auth = await createAuthClient();
  const { error } = await auth.resetPasswordForEmail(email, {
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

  const auth = await createAuthClient();
  const {
    data: { user },
  } = await auth.getUser();
  if (!user) return { error: "This link has expired. Request a new one." };

  const { error } = await auth.updateUser({ password: parsed.data.password });
  if (error) return { error: describeAuthError("Password update", error) };

  redirect("/dashboard");
}

// "local" keeps the person's other devices signed in: a host signing out on a laptop must not be
// thrown out on the phone they are scoring with.
export async function signOut(): Promise<void> {
  const auth = await createAuthClient();
  await auth.signOut({ scope: "local" });
}
