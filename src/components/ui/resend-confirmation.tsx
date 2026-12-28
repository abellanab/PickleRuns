"use client";

import { useActionState } from "react";
import { resendConfirmation } from "@/app/(auth)/actions";

export function ResendConfirmation({ email }: { email: string }) {
  const [state, formAction, isPending] = useActionState(resendConfirmation, null);

  if (state && "sent" in state) {
    return (
      <p role="status" className="font-body text-[13px] text-text-secondary leading-[1.5] animate-fade-in">
        If that email still needs confirming, a new link is on its way. Use the newest one.
      </p>
    );
  }

  return (
    <form action={formAction} className="w-full flex flex-col gap-2">
      <input type="hidden" name="email" value={email} />
      <button
        type="submit"
        disabled={isPending}
        className="w-full h-11 flex items-center justify-center rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase transition-[color,background-color,border-color,transform] hover:bg-bg-hover hover:text-text-primary active:scale-[0.97] disabled:opacity-60"
      >
        {isPending ? "Sending…" : "Send a new link"}
      </button>
      {state && "error" in state && (
        <p role="alert" className="font-body text-[13px] text-danger animate-slide-in">
          {state.error}
        </p>
      )}
    </form>
  );
}
