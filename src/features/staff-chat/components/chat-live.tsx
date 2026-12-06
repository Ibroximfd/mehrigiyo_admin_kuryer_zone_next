"use client";

import { useChatLive } from "../use-chat-live";
import { useStaffUnread } from "../use-staff-unread";

/**
 * Panel karkasida bir marta: chat soketi butun sayt bo'ylab ochiq — menyudagi
 * son va ro'yxat chat sahifasi yopiq turganda ham yangilanadi. Chat yo'q
 * serverda (son yuklanmadi) soket ochilmaydi.
 */
export function ChatLive() {
  const { data } = useStaffUnread();
  useChatLive(data !== undefined);
  return null;
}
