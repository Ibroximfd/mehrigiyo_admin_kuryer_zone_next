import { ArrowLeftRight, BookOpen, Building2, Hexagon, MessagesSquare, Receipt, Star, Table, Truck, Warehouse, ChartColumnBig, type LucideIcon } from "lucide-react";

import { ROUTES } from "@/lib/routes";

/**
 * Bosh kuryer sayti bo'limlari (`21_TUZILMA_V2` §4.5), tartib ish oqimi bo'yicha:
 * zakaz → kuryer → zona → sklad → hisobot → sotuv jadvali → reyting.
 * Telefonning pastki panelida oltitadan oshmaydi — `secondary` bo'lim faqat
 * menyuda (yon panel).
 */
export type NavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Menyuda alohida bandi yo'q ichki sahifalar — ochiq bo'lsa shu band faol ko'rinadi. */
  nested?: readonly string[];
  /** Telefonning pastki panelida yo'q — faqat yon panel / menyuda. */
  secondary?: boolean;
  /**
   * Bo'lim yonidagi sanagich: `urgent` — faol shoshilinch zakazlar (hujjat 123),
   * `chat` — logistlar chatidagi o'qilmaganlar (hujjat 185), `academy` — yangi
   * darslar («Qo'llanma», javob 194; server bo'limni bilmasa band yashirinadi),
   * `transfer` — logist tasdig'ini kutayotgan kuryer almashish so'rovlari (hujjat 203;
   * server bo'limni bilmasa band yashirinadi).
   */
  badge?: "urgent" | "chat" | "academy" | "transfer";
};

export const NAV: NavItem[] = [
  { href: ROUTES.orders, label: "Zakazlar", Icon: Receipt, badge: "urgent" },
  { href: ROUTES.couriers, label: "Kuryerlar", Icon: Truck },
  { href: ROUTES.zones, label: "Zonalar", Icon: Hexagon },
  // Dopusk bo'yicha yashiriladigan bo'lim yo'q — hamma bo'lim har bir bosh kuryerga ochiq (egasi, 2026-12-06).
  { href: ROUTES.sklad, label: "Sklad", Icon: Warehouse },
  { href: ROUTES.report, label: "Moliya", Icon: ChartColumnBig },
  // Logistlar bilan chat (hujjat 179 §F.2) — shaxsiy lichkalar; telefonda ham pastki panelda.
  { href: ROUTES.chat, label: "Chat", Icon: MessagesSquare, badge: "chat" },
  // Kuryer almashish (hujjat 203 §7.4) — faqat ko'rish, tasdiqlash logistda; ikkilamchi qatorda birinchi
  // (pastki panel oltita bandda to'la).
  { href: ROUTES.transfers, label: "Kuryer almashish", Icon: ArrowLeftRight, secondary: true, badge: "transfer" },
  // Sotuv jadvali (hujjat 83) — keng jadval, asosan kompyuterda. Bosh kuryerning kundalik
  // ish quroli (sotuv, pul olish, kuryerga berish): alohida dopusksiz (Moliya dopuskiga
  // bog'lansa menyuda ko'rinmasdi). Kassa olib tashlandi (egasi, 2026-11-20).
  { href: ROUTES.sheet, label: "Sotuv jadvali", Icon: Table, secondary: true },
  { href: ROUTES.ratings, label: "Reytinglar", Icon: Star, secondary: true },
  // Filiallar hisoboti (hujjat 187) — keng kartalar, asosan kompyuterda. Fayldan yuklash (javob 189)
  // alohida bo'lim emas: har filial vidjetining ichida (egasi, 2026-12-06); `/imports` — uning ichki sahifasi.
  { href: ROUTES.filials, label: "Filiallar hisoboti", Icon: Building2, secondary: true, nested: [ROUTES.imports] },
  // «Qo'llanma» — video darsliklar (hujjat 184 §2): ikkilamchi qatorda oxirgi, dopusksiz.
  { href: ROUTES.academy, label: "Qo'llanma", Icon: BookOpen, secondary: true, badge: "academy" },
];

export function isNavActive(pathname: string, item: Pick<NavItem, "href" | "nested">): boolean {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.nested ?? [])].some((href) => pathname === href || pathname.startsWith(`${href}/`));
}
