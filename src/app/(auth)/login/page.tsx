"use client";

import { Suspense, useState } from "react";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GoogleSignInButton } from "@/components/ui/GoogleSignInButton";
import { AuthBrandPanel } from "@/components/ui/auth-brand-panel";
import { ResendConfirmation } from "@/components/ui/resend-confirmation";
import { signIn, type AuthFormState } from "@/app/(auth)/actions";

const LINK_ERRORS: Record<string, string> = {
  callback_error: "Sign-in didn't complete. Please try again.",
  oauth_start_failed: "Google sign-in didn't start. Please try again.",
  confirm_error:
    "That confirmation link expired or was already used. Try signing in. If your email still needs confirming, you can get a new link here.",
};

function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const linkError = LINK_ERRORS[searchParams.get("error") ?? ""];
  const queryClient = useQueryClient();
  const [state, formAction, isPending] = useActionState(
    async (prev: AuthFormState, formData: FormData) => {
      // Signing in is a soft navigation, so what a guest or a previous person loaded would survive it.
      queryClient.clear();
      return signIn(prev, formData);
    },
    null,
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="app-shell app-shell--fluid px-5 overflow-y-auto md:overflow-visible md:px-0 md:grid md:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] md:grid-rows-[auto_1fr] xl:grid-cols-2">
      <AuthBrandPanel />
      <div className="pt-4 flex items-center md:col-start-2 md:row-start-1 md:px-10 md:pt-8 xl:px-16">
        <Link
          href="/"
          aria-label="Back to home"
          className="w-9 h-9 flex items-center justify-center rounded-sm border border-border bg-bg-surface text-text-secondary transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:border-accent-dim hover:text-accent hover:bg-accent-glow active:scale-[0.97]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
      </div>
      <div className="pt-6 flex flex-col items-center gap-[2px] animate-fade-up md:hidden">
        <Link
          href="/"
          className="font-display text-[28px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none transition-opacity hover:opacity-70"
        >
          PICKLERUNS
        </Link>
        <div className="w-12 h-0.5 bg-accent rounded-sm mt-2" />
      </div>

      <div className="flex-1 flex flex-col justify-end pb-12 md:col-start-2 md:row-start-2 md:mx-auto md:w-full md:max-w-[500px] md:justify-center md:px-10 md:py-10 xl:max-w-[516px]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-1 animate-fade-up">
            <h2 className="font-display text-[20px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none">
              Sign In
            </h2>
            <p className="font-display text-[13px] font-bold tracking-[0.1em] uppercase text-text-muted">
              Back on the court.
            </p>
          </div>

          <GoogleSignInButton label="Sign in with Google" next={next} />

          {linkError && !state && (
            <p role="alert" className="font-body text-[13px] text-danger leading-[1.5] animate-slide-in">
              {linkError}
            </p>
          )}

          <div
            className="flex items-center gap-2.5 animate-fade-up"
            style={{ animationDelay: "0.1s" }}
          >
            <div className="flex-1 h-px bg-border" />
            <span className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted">
              or
            </span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="next" value={next} />

            <div className="flex flex-col gap-1.5 animate-fade-up" style={{ animationDelay: "0.14s" }}>
              <label htmlFor="login-email" className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted pl-[2px]">
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={state?.email}
                className={cn(
                  "w-full h-13 bg-bg-surface border border-border rounded-md",
                  "px-3.5",
                  "font-body text-[16px] md:text-[15px] text-text-primary",
                  "outline-none transition-[transform,color,background-color,border-color,box-shadow,opacity]",
                  "placeholder:text-text-muted",
                  "focus:border-border-accent focus:bg-bg-hover"
                )}
                placeholder="you@example.com"
              />
            </div>

            <div className="flex flex-col gap-1.5 animate-fade-up" style={{ animationDelay: "0.18s" }}>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted pl-[2px]">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="-my-[15px] h-11 pl-3 flex items-center font-body text-[13px] font-semibold text-text-secondary underline underline-offset-2 decoration-border transition-colors hover:text-text-primary"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  className={cn(
                    "w-full h-13 bg-bg-surface border border-border rounded-md",
                    "px-3.5 pr-11",
                    "font-body text-[16px] md:text-[15px] text-text-primary",
                    "outline-none transition-[transform,color,background-color,border-color,box-shadow,opacity]",
                    "placeholder:text-text-muted",
                    "focus:border-border-accent focus:bg-bg-hover"
                  )}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {state?.error && (
              <p role="alert" className="font-body text-[13px] text-danger leading-[1.5] animate-slide-in">
                {state.error}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full h-14 mt-4 animate-fade-up"
              style={{ animationDelay: "0.22s" }}
              disabled={isPending}
            >
              {isPending ? "Signing in…" : "Sign In"}
            </Button>
          </form>

          {state?.unconfirmed && <ResendConfirmation key={state.email} email={state.email} />}

          <div
            className="flex items-center justify-center gap-1.5 animate-fade-up"
            style={{ animationDelay: "0.26s" }}
          >
            <span className="font-body text-[13px] text-text-muted">New here?</span>
            <Link
              href="/signup"
              className="-my-[11px] min-h-11 flex items-center font-body text-[13px] font-semibold text-text-secondary underline underline-offset-2 decoration-border transition-colors hover:text-text-primary"
            >
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="app-shell app-shell--fluid md:grid md:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] md:grid-rows-[auto_1fr] xl:grid-cols-2">
          <AuthBrandPanel />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
