"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/auth-store";

import { clearStaffReaction, setStaffReaction } from "./api";
import { patchMessage, updateMessages } from "./cache";
import { staffChatErrorMessage } from "./error-hints";
import { myReaction, toggleReaction } from "./reactions";
import type { MessageReaction, ReactionKind, ReactionUser } from "./reactions";
import { currentChatSelf } from "./self";
import type { StaffMessage } from "./types";

/** Ro'yxatning mazmun kaliti — kesh ma'lumotni qayta quradi, havola saqlanmaydi. */
function reactionsKey(reactions: readonly MessageReaction[]): string {
  return reactions.map((item) => `${item.reaction}:${item.count}:${item.mine ? 1 : 0}`).join("|");
}

/** Har xabarga oxirgi bosish — eski so'rov javobi yangisining ustidan yozmasin. */
const latest = new Map<number, number>();

/**
 * Reaksiya bosish (logist saytidagi `reactToMessage` bilan bir xil):
 * darhol optimistik ko'rinadi; server javobi faqat keshda hali O'ZIMIZ
 * qo'ygan ro'yxat turgan bo'lsa qo'yiladi — orada `staff_reaction` kelgan
 * bo'lsa u ustun. Xatoda avvalgi holat qaytadi.
 */
export function useToggleReaction(): (message: StaffMessage, kind: ReactionKind) => void {
  const queryClient = useQueryClient();
  const name = useAuthStore((state) => state.user?.name ?? "");

  return useCallback(
    (message: StaffMessage, kind: ReactionKind) => {
      const me: ReactionUser = { seatId: currentChatSelf().seatId ?? 0, fullName: name, avatarUrl: null };
      const previous = message.reactions;
      const removing = myReaction(previous) === kind;
      const turn = (latest.get(message.id) ?? 0) + 1;
      latest.set(message.id, turn);

      const optimistic = new Set<string>();
      const patch = (next: (current: StaffMessage) => StaffMessage) =>
        updateMessages(queryClient, message.channelId, (data) => patchMessage(data, message.id, next));
      patch((current) => {
        const reactions = toggleReaction(current.reactions, kind, me);
        optimistic.add(reactionsKey(reactions));
        return { ...current, reactions };
      });
      const settle = (reactions: MessageReaction[]) => {
        if (latest.get(message.id) !== turn) return;
        patch((current) => (optimistic.has(reactionsKey(current.reactions)) ? { ...current, reactions } : current));
      };

      const request = removing ? clearStaffReaction(message.id) : setStaffReaction(message.id, kind);
      request
        .then((next) => {
          if (next) settle(next);
        })
        .catch((error: unknown) => {
          settle(previous);
          toast.error(
            staffChatErrorMessage(error, removing ? "Reaksiyani olib tashlashda xatolik" : "Reaksiya qo'yishda xatolik"),
          );
        });
    },
    [queryClient, name],
  );
}
