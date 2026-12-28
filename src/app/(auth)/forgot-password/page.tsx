"use client";

import { useActionState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/ui/auth-shell";
import { requestPasswordReset } from "@/app/(auth)/actions";

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(requestPasswordReset, null);

  return (
    <AuthShell backHref="/login">
      <div className="flex flex-col gap-1 animate-fade-up">
        <h2 className="font-display text-[20px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none">
          Reset Password
        </h2>
        <p className="font-display text-[13px] font-bold tracking-[0.1em] uppercase text-text-muted">
          We&apos;ll email you a link.
        </p>
      </div>

      {state && "sent" in state ? (
        <p role="status" className="font-body text-[15px] leading-[1.5] text-text-secondary animate-fade-up">
          If an account exists for that email, we sent a reset link. Check your inbox and spam folder.
        </p>
      ) : (
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5 animate-fade-up" style={{ animationDelay: "0.1s" }}>
            <label
              htmlFor="forgot-email"
              className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted pl-[2px]"
            >
              Email
            </label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              required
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

          {state && "error" in state && (
            <p role="alert" className="font-body text-[13px] text-danger animate-slide-in">
              {state.error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full h-14 mt-4 animate-fade-up"
            style={{ animationDelay: "0.14s" }}
            disabled={isPending}
          >
            {isPending ? "Sending…" : "Send Reset Link"}
          </Button>
        </form>
      )}

      <div className="flex items-center justify-center gap-1.5 pt-1 animate-fade-up" style={{ animationDelay: "0.18s" }}>
        <Link
          href="/login"
          className="min-h-11 flex items-center font-body text-[13px] font-semibold text-text-secondary underline underline-offset-2 decoration-border transition-colors hover:text-text-primary"
        >
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
