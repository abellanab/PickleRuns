"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signOut } from "@/app/(auth)/actions";

const SESSION_USER_KEY = ["session-user"] as const;

export function useSessionUser() {
  return useQuery({
    queryKey: SESSION_USER_KEY,
    queryFn: async () => {
      const { data: { session } } = await createClient().auth.getSession();
      return session?.user?.id ?? null;
    },
    // Reads a cookie, not the network. Anything cached longer outlives a sign-in or sign-out and
    // gives the next person on this device the previous person's role.
    staleTime: 0,
    networkMode: "always",
  });
}

// A full page load, not a router push: it drops every cache, draft and live connection, so nothing
// of this person is left for whoever uses the device next.
export async function signOutAndLeave(): Promise<void> {
  try {
    await signOut();
  } finally {
    window.location.replace("/");
  }
}
