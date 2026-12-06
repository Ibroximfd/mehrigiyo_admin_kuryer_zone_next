"use client";

import { useAcademyHome } from "@/features/academy/use-academy";

import { NAV } from "./nav";
import type { NavItem } from "./nav";

/**
 * Menyu — hamma bo'lim ko'rinadi (dopusk bo'yicha yashirilmaydi). «Qo'llanma» —
 * server bo'limni bilgandagina (184 §7: eski serverda band chizilmaydi).
 */
export function useNavItems(): NavItem[] {
  const academy = useAcademyHome();
  return NAV.filter((item) => item.badge !== "academy" || Boolean(academy.data));
}
