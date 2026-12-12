"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { queryKeys } from "@/lib/query-keys";

import { fetchChatFeatures } from "./api";
import { NO_CHAT_FEATURES } from "./chat-features";
import type { ChatFeatures } from "./chat-features";

/** Imkoniyatlar faqat server yangilanganda o'zgaradi; soket qayta ulanganda `staff-chat` ildizi bilan yangilanadi. */
const FEATURES_STALE_MS = 10 * 60_000;

/**
 * Server e'lon qilgan chat imkoniyatlari. Javob kelguncha, xatoda va eski
 * serverda — `NO_CHAT_FEATURES` (hammasi avvalgidek). Keshda massiv yotadi:
 * tarkib o'zgarmasa havola ham o'zgarmaydi.
 */
export function useChatFeatures(): ChatFeatures {
  const { data } = useQuery({
    queryKey: queryKeys.staffChatFeatures,
    queryFn: ({ signal }) => fetchChatFeatures(signal),
    staleTime: FEATURES_STALE_MS,
  });
  return useMemo(() => (data ? new Set(data) : NO_CHAT_FEATURES), [data]);
}
