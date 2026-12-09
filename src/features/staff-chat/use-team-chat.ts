"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { queryKeys } from "@/lib/query-keys";

import { fetchTeamChannel, fetchTeamMembers, patchChannelMe } from "./api";
import { isChatUnavailable, staffChatErrorMessage } from "./error-hints";
import { refreshChatCounts } from "./realtime";
import type { StaffChannel } from "./types";

/** `hidden` — guruh bu serverda yo'q yoki rolga yopiq (403/404): hech narsa chizilmaydi. */
export type TeamChatState = "loading" | "ready" | "error" | "hidden";

/** Kuryerlar guruhi (hujjat 228) — ro'yxat tepasida qadalgan. Soket hodisalari uni qayta so'ratadi. */
export function useTeamChannel() {
  const query = useQuery({
    queryKey: queryKeys.staffChatTeam,
    queryFn: ({ signal }) => fetchTeamChannel(signal),
    staleTime: 30_000,
    retry: (count, error) => !isChatUnavailable(error) && count < 2,
  });
  const unavailable = isChatUnavailable(query.error);
  const state: TeamChatState = unavailable
    ? "hidden"
    : query.data
      ? "ready"
      : query.isError
        ? "error"
        : "loading";
  return { channel: unavailable ? null : (query.data ?? null), state, refetch: query.refetch };
}

/** A'zolar — varaq ochiq bo'lganda. */
export function useTeamMembers(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.staffChatTeamMembers,
    queryFn: ({ signal }) => fetchTeamMembers(signal),
    enabled,
    staleTime: 30_000,
    retry: (count, error) => !isChatUnavailable(error) && count < 2,
  });
}

/** Guruh ovozini o'chirish / yoqish — belgi darhol almashadi, server rad etsa qaytadi. */
export function useMuteTeam() {
  const queryClient = useQueryClient();
  const setMuted = (muted: boolean) =>
    queryClient.setQueryData<StaffChannel>(queryKeys.staffChatTeam, (team) =>
      team ? { ...team, state: { ...team.state, muted } } : team,
    );

  return useMutation({
    mutationFn: ({ channelId, muted }: { channelId: number; muted: boolean }) => patchChannelMe(channelId, { muted }),
    onMutate: ({ muted }) => {
      setMuted(muted);
    },
    onError: (error, { muted }) => {
      setMuted(!muted);
      toast.error(staffChatErrorMessage(error, "Saqlab bo'lmadi"));
    },
    onSettled: () => refreshChatCounts(queryClient),
  });
}
