"use client";

import { useEffect, useId, useRef, type FormEvent, type PointerEvent, type MouseEvent } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useFeedbackIsGuest, useSendFeedbackMutation } from "@/hooks/use-feedback";
import { ApiError } from "@/lib/api/client";
import { toFeedbackPage } from "@/lib/feedback-page";
import { useFeedbackStore, type FeedbackDraft } from "@/stores/feedback.store";
import type { CreateFeedbackInput } from "@/validators";

const KINDS: { value: FeedbackDraft["kind"]; label: string }[] = [
  { value: "bug", label: "Bug" },
  { value: "idea", label: "Idea" },
  { value: "other", label: "Other" },
];

const MAX_MESSAGE = 2000;
const COUNTER_FROM = 1800;

const LABEL_CLASS = "font-display text-[11px] font-bold tracking-[0.14em] uppercase text-text-muted";
const FIELD_CLASS =
  "w-full px-3 rounded-md border border-border bg-bg-surface font-body text-[16px] md:text-[15px] text-text-primary placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-accent/50 read-only:opacity-60";

function errorText(error: Error): string {
  if (error instanceof ApiError && !["NETWORK", "INTERNAL"].includes(error.code)) return error.message;
  return "We couldn't send your feedback. Please try again.";
}

type FeedbackPanelProps = {
  isPending: boolean;
  isSuccess: boolean;
  error: Error | null;
  onSend: (input: CreateFeedbackInput) => void;
  onClose: () => void;
};

function FeedbackPanel({ isPending, isSuccess, error, onSend, onClose }: FeedbackPanelProps) {
  const pathname = usePathname();
  const isGuest = useFeedbackIsGuest();
  const draft = useFeedbackStore((s) => s.draft);
  const updateDraft = useFeedbackStore((s) => s.updateDraft);
  const panelRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);
  const pressedBackdrop = useRef(false);
  const id = useId();

  const message = draft.message.trim();

  useEffect(() => {
    const opener = document.activeElement;
    // Focusing the field on a phone would open the keyboard over the rest of the form.
    const hasKeyboard = window.matchMedia("(pointer: fine)").matches;
    (hasKeyboard && messageRef.current ? messageRef.current : panelRef.current)?.focus();
    return () => {
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (isSuccess) doneRef.current?.focus();
  }, [isSuccess]);

  // Capture phase, so Escape does not also close a drawer that is open underneath.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const items = panel.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), textarea");
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active) || active === panel;
      if (e.shiftKey && (outside || active === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (!panel.contains(active) || active === last)) {
        e.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  // A text selection dragged out of the panel ends in a click here, so the press must start here too.
  function handleBackdropPress(e: PointerEvent<HTMLDivElement>) {
    pressedBackdrop.current = e.target === e.currentTarget;
  }

  function handleBackdropClick(e: MouseEvent<HTMLDivElement>) {
    if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (message.length === 0) return;
    const contactEmail = isGuest ? draft.contactEmail.trim() : "";
    onSend({
      kind: draft.kind,
      message,
      page: toFeedbackPage(pathname),
      ...(contactEmail ? { contactEmail } : {}),
    });
  }

  return (
    <>
      <div className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm animate-fade-in" />
      <div
        onPointerDown={handleBackdropPress}
        onClick={handleBackdropClick}
        className="fixed inset-0 z-[111] flex items-center justify-center px-5"
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-title`}
          tabIndex={-1}
          className="w-full max-w-[320px] md:max-w-[400px] max-h-[90dvh] overflow-y-auto bg-bg-raised border border-border rounded-xl p-6 flex flex-col gap-5 outline-none animate-scale-in"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <h2
                id={`${id}-title`}
                className="font-display text-[16px] font-black tracking-[0.06em] uppercase text-text-primary"
              >
                Send feedback
              </h2>
              {!isSuccess && (
                <p className="font-body text-[13px] text-text-secondary leading-[1.5]">
                  Tell us what broke or what would make PickleRuns better.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex-shrink-0 w-11 h-11 -mt-2 -mr-2 flex items-center justify-center rounded-sm text-text-muted hover:text-text-primary transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isSuccess ? (
            <div className="flex flex-col gap-5 animate-fade-in">
              <p role="status" className="font-body text-[15px] text-text-primary leading-[1.5]">
                Thanks, we got it.
              </p>
              <button
                ref={doneRef}
                type="button"
                onClick={onClose}
                className="w-full h-11 flex items-center justify-center rounded-md bg-accent text-bg font-display text-[13px] font-black tracking-[0.08em] uppercase transition-[opacity,transform] hover:opacity-90 active:scale-[0.97]"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <fieldset disabled={isPending} className="min-w-0 border-0">
                <legend className="sr-only">Type of feedback</legend>
                <div className="grid grid-cols-3 gap-2">
                  {KINDS.map(({ value, label }) => (
                    <label key={value} className="relative cursor-pointer">
                      <input
                        type="radio"
                        name={`${id}-kind`}
                        value={value}
                        checked={draft.kind === value}
                        onChange={() => updateDraft({ kind: value })}
                        className="peer sr-only"
                      />
                      <span className="h-11 flex items-center justify-center rounded-md border border-border bg-bg-surface font-display text-[13px] font-bold tracking-[0.06em] uppercase text-text-secondary transition-colors peer-checked:border-border-accent peer-checked:bg-accent-glow peer-checked:text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50">
                        {label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${id}-message`} className={LABEL_CLASS}>
                    Message
                  </label>
                  {draft.message.length >= COUNTER_FROM && (
                    <span className="font-body text-[12px] tabular-nums text-text-muted">
                      {draft.message.length}/{MAX_MESSAGE}
                    </span>
                  )}
                </div>
                <textarea
                  ref={messageRef}
                  id={`${id}-message`}
                  value={draft.message}
                  onChange={(e) => updateDraft({ message: e.target.value })}
                  readOnly={isPending}
                  required
                  rows={5}
                  maxLength={MAX_MESSAGE}
                  placeholder="What should we improve?"
                  className={`${FIELD_CLASS} py-2.5 leading-[1.5] resize-none`}
                />
              </div>

              {isGuest && (
                <div className="flex flex-col gap-2">
                  <label htmlFor={`${id}-email`} className={LABEL_CLASS}>
                    Email (optional)
                  </label>
                  <input
                    id={`${id}-email`}
                    type="email"
                    value={draft.contactEmail}
                    onChange={(e) => updateDraft({ contactEmail: e.target.value })}
                    readOnly={isPending}
                    maxLength={254}
                    autoComplete="email"
                    placeholder="you@example.com"
                    aria-describedby={`${id}-email-hint`}
                    className={`${FIELD_CLASS} h-11`}
                  />
                  <span id={`${id}-email-hint`} className="font-body text-[12px] text-text-muted">
                    Only if you want a reply.
                  </span>
                </div>
              )}

              {error && (
                <span role="alert" className="font-body text-[13px] text-[#ff6060] animate-fade-in">
                  {errorText(error)}
                </span>
              )}

              <div className="flex flex-col gap-2.5">
                <button
                  type="submit"
                  disabled={message.length === 0}
                  aria-disabled={isPending}
                  className="w-full h-11 flex items-center justify-center rounded-md bg-accent text-bg font-display text-[13px] font-black tracking-[0.08em] uppercase transition-[opacity,transform] hover:opacity-90 disabled:opacity-50 aria-disabled:opacity-50 active:scale-[0.97]"
                >
                  {isPending ? "Sending…" : "Send"}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full h-11 flex items-center justify-center rounded-md border border-border bg-bg-surface text-text-secondary font-display text-[13px] font-bold tracking-[0.08em] uppercase transition-[color,background-color,border-color,transform] hover:bg-bg-hover hover:text-text-primary active:scale-[0.97]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </>
  );
}

// The mutation lives here, not in the panel, so closing while a message is sending neither loses
// the result nor lets the same draft be sent twice.
export function FeedbackDialog() {
  const isOpen = useFeedbackStore((s) => s.isOpen);
  const closeFeedback = useFeedbackStore((s) => s.closeFeedback);
  const resetDraft = useFeedbackStore((s) => s.resetDraft);
  const { mutate, reset, isPending, isSuccess, error } = useSendFeedbackMutation();
  // isPending only updates on the next render, which a fast double tap or close can beat.
  const sending = useRef(false);

  if (!isOpen) return null;

  function handleSend(input: CreateFeedbackInput) {
    if (sending.current) return;
    sending.current = true;
    mutate(input, {
      onSuccess: resetDraft,
      onSettled: () => {
        sending.current = false;
      },
    });
  }

  function handleClose() {
    closeFeedback();
    if (!sending.current) reset();
  }

  return (
    <FeedbackPanel
      isPending={isPending}
      isSuccess={isSuccess}
      error={error}
      onSend={handleSend}
      onClose={handleClose}
    />
  );
}
