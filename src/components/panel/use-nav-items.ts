"use client";

import { useAcademyHome } from "@/features/academy/use-academy";
import { useTransfersAvailable } from "@/features/courier-transfer/use-courier-transfers";

import { NAV } from "./nav";
import type { NavItem } from "./nav";

/**
 * Menyu — hamma bo'lim ko'rinadi (dopusk bo'yicha yashirilmaydi). «Qo'llanma» —
 * server bo'limni bilgandagina (184 §7: eski serverda band chizilmaydi);
 * «Kuryer almashish» ham (hujjat 203: prodda hali yo'q).
 */
export function useNavItems(): NavItem[] {
  const academy = useAcademyHome();
  const transfers = useTransfersAvailable();
  return NAV.filter(
    (item) => (item.badge !== "academy" || Boolean(academy.data)) && (item.badge !== "transfer" || transfers),
  );
}
