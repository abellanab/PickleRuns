"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/ui/auth-shell";
import { useSessionUser } from "@/hooks/use-session";
import { updatePassword } from "@/app/(auth)/actions";

const INPUT_CLASS = cn(
  "w-full h-13 bg-bg-surface border border-border rounded-md",
  "px-3.5",
  "font-body text-[16px] md:text-[15px] text-text-primary",
  "outline-none transition-[transform,color,background-color,border-color,box-shadow,opacity]",
  "placeholder:text-text-muted",
  "focus:border-border-accent focus:bg-bg-hover"
);

const LABEL_CLASS =
  "font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted pl-[2px]";

function ResetForm() {
  const [state, formAction, isPending] = useActionState(updatePassword, null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <>
      <div className="flex flex-col gap-1 animate-fade-up">
        <h2 className="font-display text-[20px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none">
          New Password
        </h2>
        <p className="font-display text-[13px] font-bold tracking-[0.1em] uppercase text-text-muted">
          Choose one you&apos;ll remember.
        </p>
      </div>

      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5 animate-fade-up" style={{ animationDelay: "0.1s" }}>
          <label htmlFor="reset-password" className={LABEL_CLASS}>
            New Password
          </label>
          <div className="relative">
            <input
              id="reset-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              className={cn(INPUT_CLASS, "pr-12")}
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-text-muted hover:text-text-secondary transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 animate-fade-up" style={{ animationDelay: "0.14s" }}>
          <label htmlFor="reset-confirm" className={LABEL_CLASS}>
            Confirm Password
          </label>
          <input
            id="reset-confirm"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            className={INPUT_CLASS}
            placeholder="••••••••"
          />
        </div>

        {state?.error && (
          <p role="alert" className="font-body text-[13px] text-danger animate-slide-in">
            {state.error}
          </p>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full h-14 mt-4 animate-fade-up"
          style={{ animationDelay: "0.18s" }}
          disabled={isPending}
        >
          {isPending ? "Saving…" : "Set Password"}
        </Button>
      </form>
    </>
  );
}

function ExpiredNotice() {
  return (
    <>
      <div className="flex flex-col gap-1 animate-fade-up">
        <h2 className="font-display text-[20px] font-black tracking-[-0.01em] uppercase text-text-primary leading-none">
          Link Expired
        </h2>
        <p className="font-display text-[13px] font-bold tracking-[0.1em] uppercase text-text-muted">
          This link has expired.
        </p>
      </div>
      <p role="alert" className="font-body text-[15px] leading-[1.5] text-text-secondary animate-fade-up">
        Reset links work once and stop working after a short time. Request a new one to keep going.
      </p>
      <Link
        href="/forgot-password"
        className="w-full h-14 flex items-center justify-center rounded-md bg-accent text-bg font-display text-[15px] font-extrabold tracking-[0.1em] uppercase transition-[transform,color,background-color,border-color,box-shadow,opacity] hover:-translate-y-px hover:bg-[#d4ff40] active:scale-[0.98] animate-fade-up"
      >
        Request a new link
      </Link>
    </>
  );
}

export default function ResetPasswordPage() {
  const { data: userId, isPending } = useSessionUser();

  return (
    <AuthShell backHref="/login">
      {isPending ? null : userId ? <ResetForm /> : <ExpiredNotice />}
    </AuthShell>
  );
}
