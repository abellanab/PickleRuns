"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiPost, apiPatch } from "@/lib/api/client";
import { useProfile } from "@/hooks/use-profile";

export type QueueEntry = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  status: "waiting" | "marked_out" | "removed";
  // Only sent to the host.
  paid?: boolean;
  gamesPlayed: number;
  courtNumber: number | null;
  courtColor: string | null;
  wins: number;
  losses: number;
  lastResult: "win" | "loss" | null;
  isHost: boolean;
};

export type QueueData = {
  onCourt: QueueEntry[];
  waiting: QueueEntry[];
};

export function useQueue(code: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["queue", code],
    queryFn: () => apiGet<QueueData>(`/api/runs/${code}/queue`),
  });
}

export function useUpdateQueueStatusMutation(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      entryId: string;
      status: "waiting" | "marked_out" | "removed";
    }) =>
      apiPatch(`/api/runs/${code}/queue/${input.entryId}`, { status: input.status }),
    // Realtime is the fast path; this is the seatbelt for flaky court wifi or
    // a dead websocket — refetch the queue so the host's screen reflects the
    // server truth even when the realtime push never arrived.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["queue", code] });
      queryClient.invalidateQueries({ queryKey: ["courts", code] });
    },
  });
}

// Optimistic, unlike useUpdateQueueStatusMutation above. A paid toggle is an
// in-place scalar flip — the player never moves between onCourt/waiting or gets
// repositioned — so the cache patch always matches what the server returns, with
// no risk of guessing wrong. Hosts also tap down the list rapidly at collection
// time and need instant feedback; an invalidate-then-refetch round trip per tap
// would feel laggy. Status changes can move/reorder players, so they stay
// non-optimistic and lean on the realtime + invalidate path instead.
export function useUpdateQueuePaidMutation(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { entryId: string; paid: boolean }) =>
      apiPatch(`/api/runs/${code}/queue/${input.entryId}`, { paid: input.paid }),
    onMutate: async ({ entryId, paid }) => {
      await queryClient.cancelQueries({ queryKey: ["queue", code] });
      const previous = queryClient.getQueryData<QueueData>(["queue", code]);
      queryClient.setQueryData<QueueData>(["queue", code], (old) =>
        old
          ? {
              onCourt: old.onCourt.map((e) => (e.id === entryId ? { ...e, paid } : e)),
              waiting: old.waiting.map((e) => (e.id === entryId ? { ...e, paid } : e)),
            }
          : old,
      );
      return { previous };
    },
    onError: (_err, _input, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(["queue", code], ctx.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["queue", code] });
    },
  });
}

export function useAddQueueEntryMutation(
  code: string,
  mode: "self_join" | "host_add" = "self_join",
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (displayName: string) => {
      const submit = () => apiPost<{ id: string; position: number; displayName: string }>(
        `/api/runs/${code}/queue`, { displayName, mode },
      );
      // Serialize the first submission across tabs so the next request already
      // carries the cookie set by the first one.
      return mode === "self_join" && navigator.locks
        ? navigator.locks.request(`pickleruns:join:${code.replace("-", "").toUpperCase()}`, submit)
        : submit();
    },
    onSuccess: () => {
      if (mode === "self_join") queryClient.invalidateQueries({ queryKey: ["runs"] });
      queryClient.invalidateQueries({ queryKey: ["queue", code] });
      queryClient.invalidateQueries({ queryKey: ["courts", code] });
    },
  });
}

export function useJoinAsHostMutation(code: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (displayName: string) =>
      apiPost<{ id: string; position: number }>(`/api/runs/${code}/queue`, {
        displayName,
        mode: "host_self",
      }),
    onSuccess: (data) => {
      try {
        localStorage.setItem(`pickleruns:entry:${code}`, data.id);
      } catch {
        // storage unavailable; the entry is still in the rotation
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["queue", code] });
      queryClient.invalidateQueries({ queryKey: ["courts", code] });
    },
  });
}

export function useHostJoinAsPlayer(code: string, isHost: boolean) {
  const queueQuery = useQueue(code);
  const profileQuery = useProfile({ enabled: isHost });
  const mutation = useJoinAsHostMutation(code);

  const queue = queueQuery.data;
  const alreadyIn = !!queue && [...queue.onCourt, ...queue.waiting].some((e) => e.isHost);
  const displayName = profileQuery.data?.displayName?.trim() || null;
  const alreadyInQueueError =
    mutation.error instanceof ApiError && mutation.error.code === "ALREADY_IN_QUEUE";

  return {
    visible: isHost && !!queue && !alreadyIn,
    displayName,
    pending: mutation.isPending,
    error: mutation.error instanceof ApiError && ["NAME_TAKEN", "VALIDATION"].includes(mutation.error.code)
      ? `${mutation.error.message} Change your name in Account to join.`
      : mutation.isError && !alreadyInQueueError ? mutation.error.message : null,
    join: () => {
      if (displayName) mutation.mutate(displayName);
    },
  };
}

export function useReorderQueueMutation(code: string) {
  const queryClient = useQueryClient();
  const mutationKey = ["queue-reorder", code];
  return useMutation({
    mutationKey,
    mutationFn: (entryIds: string[]) =>
      apiPatch<{ entryIds: string[] }>(`/api/runs/${code}/queue/reorder`, { entryIds }),
    onMutate: async (entryIds) => {
      await queryClient.cancelQueries({ queryKey: ["queue", code] });
      const previous = queryClient.getQueryData<QueueData>(["queue", code]);
      queryClient.setQueryData<QueueData>(["queue", code], (old) => {
        if (!old) return old;
        const byId = new Map(old.waiting.map((e) => [e.id, e]));
        const reordered = entryIds.flatMap((id) => byId.get(id) ?? []);
        return reordered.length === old.waiting.length ? { ...old, waiting: reordered } : old;
      });
      return { previous };
    },
    onError: (_err, _input, ctx) => {
      if (ctx?.previous && queryClient.isMutating({ mutationKey }) <= 1) {
        queryClient.setQueryData(["queue", code], ctx.previous);
      }
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) <= 1) {
        queryClient.invalidateQueries({ queryKey: ["queue", code] });
        queryClient.invalidateQueries({ queryKey: ["courts", code] });
      }
    },
  });
}
