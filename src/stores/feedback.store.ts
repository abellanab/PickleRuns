import { create } from "zustand";
import type { CreateFeedbackInput } from "@/validators";

export type FeedbackDraft = {
  kind: CreateFeedbackInput["kind"];
  message: string;
  contactEmail: string;
};

type FeedbackState = {
  isOpen: boolean;
  draft: FeedbackDraft;
  openFeedback: (opener: HTMLElement | null) => void;
  closeFeedback: () => void;
  updateDraft: (patch: Partial<FeedbackDraft>) => void;
  resetDraft: () => void;
};

const EMPTY_DRAFT: FeedbackDraft = { kind: "idea", message: "", contactEmail: "" };

export const useFeedbackStore = create<FeedbackState>((set) => ({
  isOpen: false,
  draft: EMPTY_DRAFT,
  // Safari does not focus a clicked button, and the dialog returns focus to whatever had it.
  openFeedback: (opener) => {
    opener?.focus();
    set({ isOpen: true });
  },
  closeFeedback: () => set({ isOpen: false }),
  updateDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  resetDraft: () => set({ draft: EMPTY_DRAFT }),
}));
