"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useDeleteAccountMutation } from "@/hooks/use-profile";
import { signOutAndLeave } from "@/hooks/use-session";

export type DeleteAccountDialogProps = {
  open: boolean;
  onClose: () => void;
};

const CONFIRM_WORD = "DELETE";

function DeleteAccountForm({ onClose }: Pick<DeleteAccountDialogProps, "onClose">) {
  const [typed, setTyped] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const deleteAccount = useDeleteAccountMutation();
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const descId = useId();

  const busy = deleteAccount.isPending || signingOut;
  const canConfirm = typed === CONFIRM_WORD && !busy;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (busy) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canConfirm) return;
    try {
      await deleteAccount.mutateAsync();
    } catch {
      return;
    }
    setSigningOut(true);
    await signOutAndLeave();
  }

  return (
    <>
      <div className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm animate-fade-in" onClick={busy ? undefined : onClose} />
      <div className="fixed inset-0 z-[111] pointer-events-none flex items-center justify-center px-5">
        <form
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descId}
          onSubmit={handleSubmit}
          className="pointer-events-auto w-full max-w-[360px] md:max-w-[440px] max-h-[90dvh] overflow-y-auto bg-bg-raised border border-border rounded-xl p-6 flex flex-col gap-5 animate-scale-in"
        >
          <div className="flex flex-col gap-3">
            <span
              id={titleId}
              className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-[#ff6060]"
            >
              Delete account
            </span>
            <div id={descId} className="flex flex-col gap-2.5 font-body text-[13px] text-text-secondary leading-[1.5]">
              <p>
                This permanently deletes your account, your profile photo, your payment QR, and every run you
                hosted, including all of their games, scores and player names.
              </p>
              <p>If you have an active run, it is ended and deleted.</p>
              <p className="font-semibold text-text-primary">This cannot be undone.</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${titleId}-confirm`}
              className="font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted"
            >
              Type {CONFIRM_WORD} to confirm
            </label>
            <input
              ref={inputRef}
              id={`${titleId}-confirm`}
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={busy}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="w-full h-12 px-3.5 rounded-md border border-border bg-bg-surface font-body text-[16px] md:text-[15px] text-text-primary outline-none focus:border-danger disabled:opacity-60"
            />
            {deleteAccount.isError && (
              <span role="alert" className="font-body text-[13px] text-[#ff6060] animate-fade-in">
                {deleteAccount.error.message}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="submit"
              disabled={!canConfirm}
              className="w-full h-12 flex items-center justify-center rounded-md bg-danger text-white font-display text-[13px] font-black tracking-[0.08em] uppercase transition-[opacity,transform] hover:opacity-90 disabled:opacity-40 active:scale-[0.97]"
            >
              {busy ? "Deleting…" : "Delete my account"}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="w-full h-12 flex items-center justify-center rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase transition-[color,background-color,border-color,transform] hover:bg-bg-hover hover:text-text-primary disabled:opacity-50 active:scale-[0.97]"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

export default function DeleteAccountDialog({ open, onClose }: DeleteAccountDialogProps) {
  if (!open) return null;
  return <DeleteAccountForm onClose={onClose} />;
}
