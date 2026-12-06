"use client";

import { useQuery } from "@tanstack/react-query";

import { isEndpointMissing } from "@/lib/api-availability";
import { academyKeys } from "@/lib/query-keys";
import { useLocaleStore } from "@/stores/locale-store";

import { fetchAcademyHome } from "./api";
import type { AcademyHome } from "./types";

/** Ro'yxat 60 soniya yangi hisoblanadi (184 §6); soket hodisasi darhol yangilaydi. */
const HOME_STALE_MS = 60_000;

/**
 * `GET academy/` — bosh sahifa ham, menyudagi son ham shundan (bitta so'rov).
 * Server bo'limni bilmasa (eski server, `404` kodsiz) — `null`: menyuda band
 * chizilmaydi, sayt yiqilmaydi (184 §7).
 */
export function useAcademyHome() {
  return useQuery<AcademyHome | null>({
    queryKey: academyKeys.home,
    queryFn: async ({ signal }) => {
      try {
        return await fetchAcademyHome(signal);
      } catch (error) {
        if (isEndpointMissing(error)) return null;
        throw error;
      }
    },
    staleTime: HOME_STALE_MS,
    retry: 1,
  });
}

/** Server matnini rus tilida ko'rsatish kerakmi (`title_ru`). */
export function useAcademyRussian(): boolean {
  return useLocaleStore((state) => state.locale) === "ru";
}
