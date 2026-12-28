"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { apiPost } from "@/lib/api/client";
import type { CreateFeedbackInput } from "@/validators";

export function useSendFeedbackMutation() {
  return useMutation({
    // Offline, the default would pause the request and show "Sending" forever instead of an error.
    networkMode: "always",
    mutationFn: (input: CreateFeedbackInput) => apiPost<{ id: string }>("/api/feedback", input),
  });
}

// Not useSessionUser: the dialog is mounted on every page, so a static import would add the Supabase
// client to the landing page, and that query is cached for good, so a guest result read there would
// still be served after signing in.
export function useFeedbackIsGuest(): boolean {
  const { data: signedIn, isPending } = useQuery({
    queryKey: ["feedback-signed-in"],
    queryFn: async () => {
      const { createClient } = await import("@/lib/supabase/client");
      const {
        data: { session },
      } = await createClient().auth.getSession();
      return session !== null;
    },
    gcTime: 0,
    networkMode: "always",
  });
  return !isPending && !signedIn;
}
