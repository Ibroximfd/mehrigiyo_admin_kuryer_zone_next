/**
 * Marshrutlar — bosh kuryer saytining barcha manzillari bitta joyda.
 * Bo'limlar ildizda (alohida sayt, 2026-10-30); filtr va tanlov holati
 * so'rov parametrida (`nuqs`), alohida `[id]` sahifa yo'q — statik eksport.
 */
export const ROUTES = {
  login: "/login",
  home: "/",
  orders: "/",
  couriers: "/couriers",
  zones: "/zones",
  sklad: "/sklad",
  report: "/report",
  sheet: "/sheet",
  ratings: "/ratings",
  /** Kuryer almashish so'rovlari (hujjat 203 §7.4) — faqat ko'rish; filtr `?status=&courier=`. */
  transfers: "/transfers",
  /** «Filiallar hisoboti» (hujjat 187); filial sahifasi — `?filial=<id>` (statik eksport). */
  filials: "/filials",
  /**
   * Fayldan yuklash (hujjat 178-B, javob 189) — menyuda alohida bo'lim emas, filial vidjetidan
   * ochiladi (egasi, 2026-12-06): yuklash ko'rib chiqishi — `?import=<id>`, filial tarixi — `?f=<id>`.
   */
  imports: "/imports",
  importDetail: (importId: number) => `/imports?import=${importId}`,
  importHistory: (filialId: number) => `/imports?f=${filialId}`,
  /** Logistlar bilan chat (hujjat 179/185); suhbat — `?channel=<id>`. */
  chat: "/chat",
  /** «Qo'llanma» — video darsliklar (hujjat 184 §2); ochiq dars — `?dars=<id>`. */
  academy: "/academy",
  /** Zakaz tafsiloti — «Zakazlar» sahifasida `?order=<id>` paneli. */
  orderDetail: (orderId: string) => `/?order=${encodeURIComponent(orderId)}`,
  /** Zakazni raqami bo'yicha qidirish — chatdagi raqam havolasi (`lookup/` yo'q serverda). */
  orderSearch: (orderNumber: string) => `/?scope=all&q=${encodeURIComponent(orderNumber)}`,
} as const;
