/**
 * Backend manzillari — logist sayti uchun yagona manba.
 *
 * Har ikkala rejimda ham nisbiy `/api` ishlatiladi:
 *   production  → nginx backendga proxy qiladi (`nginx.conf`);
 *   development → dev-proxy uzatadi (`scripts/dev.mjs`).
 * Natijada CORS muammosi umuman chiqmaydi.
 *
 * Qaysi backend (test yoki prod) — `config/servers.mjs` da tanlanadi va
 * `next.config.ts` orqali bu yerga `NEXT_PUBLIC_*` sifatida yetib keladi.
 * Shu sababli host bu faylda qo'lda yozilmaydi.
 *
 * Logist endpointlari `BACKEND-LOGIST.md` kontraktidan. Backend hali
 * chiqarmagan bo'lsa 404 keladi — chaqiruvchi buni "hali tayyor emas" deb
 * yumshoq qabul qiladi (`lib/api-availability.ts`).
 */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";

/** Faol server nomi: `"prod"` yoki `"test"`. */
export const SERVER_NAME = process.env.NEXT_PUBLIC_SERVER ?? "prod";

/** Faol backend hosti — nisbiy yo'l ishlamaydigan joylar uchun. */
export const BACKEND_HOST =
  process.env.NEXT_PUBLIC_BACKEND_HOST ?? "my.imorganic.uz";

/**
 * WebSocket manzili. Dev rejimda `next dev` WS'ni proksilay olmaydi, shuning
 * uchun brauzer to'g'ridan-to'g'ri dev-proxy'ga ulanadi (`scripts/dev.mjs`,
 * `upgrade`); production'da nginx `/ws` ni backendga uzatadi (`nginx.conf`).
 */
export function wsUrl(path: string): string {
  if (process.env.NODE_ENV === "development") {
    return `ws://127.0.0.1:${process.env.NEXT_PUBLIC_DEV_PROXY_PORT ?? 3031}${path}`;
  }
  const host = typeof window !== "undefined" ? window.location.host : BACKEND_HOST;
  return `wss://${host}${path}`;
}

export const ENDPOINTS = {
  // ── Auth (CRM bilan bir xil) ─────────────────────────────────────────────
  operatorLogin: "/operator/login/",
  refresh: "/user/refresh/",

  // ── Lug'at ───────────────────────────────────────────────────────────────
  /** Viloyat + tumanlar lug'ati (ETag, 1 soat kesh). `/api/meta/` — operator emas. */
  metaRegions: "/meta/regions/",

  // ── Bosh kuryer (backend K1, 2026-10-30 §C) ─────────────────────────────
  /** Bosh kuryer bo'limi — rol `chief_courier`, aks holda `403`. */
  chiefMe: "/operator/chief/me/",
  chiefOrders: "/operator/chief/orders/",
  chiefOrderCandidates: (id: string) => `/operator/chief/orders/${id}/candidates/`,
  chiefOrderAssign: (id: string) => `/operator/chief/orders/${id}/assign/`,
  /** Zakaz detali va tarixi (`history[]`, V4). */
  chiefOrder: (id: string) => `/operator/chief/orders/${id}/`,
  /** Manzilni tuzatish (o'z viloyatlari ichida) va logistga qaytarish — `25_MANZIL_OZGARISHI` §5. */
  chiefOrderAddress: (id: string) => `/operator/chief/orders/${id}/address/`,
  chiefOrderReturn: (id: string) => `/operator/chief/orders/${id}/return/`,
  /** Ochiq zakazni bekor qilish — fayldan kelgan yoki `auto_confirm` filial zakazi (javob 199 K1). */
  chiefOrderCancel: (id: string) => `/operator/chief/orders/${id}/cancel/`,
  /**
   * Yopilgan zakazni «Yo'lda»ga qaytarish — bitta va ko'p (≤ 200 id), javob 166 §1.
   * Hisobot kunini o'zgartirish — `chiefOrder(id)` ga `PATCH` (§2).
   */
  chiefOrderReopen: (id: string) => `/operator/chief/orders/${id}/reopen/`,
  chiefOrdersReopen: "/operator/chief/orders/reopen/",
  /** Avto-taqsimlash: reja va tasdiqlangan rejani yuborish (V5). */
  chiefAutoAssignPreview: "/operator/chief/orders/auto-assign/preview/",
  chiefAutoAssignApply: "/operator/chief/orders/auto-assign/apply/",
  /**
   * Shoshilinch zakazlar (hujjat 123 §4): faol shoshilinchlar ro'yxati (har 15 s
   * so'raladi — bu saytda soket yo'q) va bosh kuryerning «Qabul qildim»i.
   */
  chiefOrdersUrgent: "/operator/chief/orders/urgent/",
  chiefOrderUrgentAck: (id: string) => `/operator/chief/orders/${id}/urgent/ack/`,
  /** Filtrdagi hamma kuryersiz zakazni bitta kuryerga (hujjat 68 §2.1). */
  chiefBulkAssign: "/operator/chief/orders/bulk-assign/",
  /** Id ro'yxati bo'yicha berish / almashtirish / olish, 1..200 zakaz (147-javob B1; prodda hali yo'q). */
  chiefBulkReassign: "/operator/chief/orders/bulk-reassign/",
  /**
   * Kuryerdan kuryerga uzatish so'rovlari (hujjat 203 §7.1) — faqat ko'rish: `?status=&courier_id=&page=&page_size=`,
   * javobda `pending_count` (menyudagi son). Tasdiqlash/rad etish bosh kuryerga yo'q — faqat logist.
   */
  chiefCourierTransfers: "/operator/chief/courier-transfers/",
  /** Filiallar ro'yxati (V14). */
  chiefFilials: "/operator/chief/filials/",
  /** Zakaz beradigan call-markazlar (136-javob §2): birinchisi — logistika filialining o'zi (`is_hub`). */
  chiefSalesCenters: "/operator/chief/sales-centers/",
  chiefCouriers: "/operator/chief/couriers/",
  chiefCourier: (id: number) => `/operator/chief/couriers/${id}/`,
  /** Kuryer login/paroli (hujjat 67): ko'rish, parol qo'yish (akkaunt ham ochadi), qurilmadan chiqarish. */
  chiefCourierCredentials: (id: number) => `/operator/chief/couriers/${id}/credentials/`,
  chiefCourierSetPassword: (id: number) => `/operator/chief/couriers/${id}/set-password/`,
  chiefCourierLogoutDevice: (id: number) => `/operator/chief/couriers/${id}/logout-device/`,
  chiefZones: "/operator/chief/zones/",
  chiefZone: (id: number) => `/operator/chief/zones/${id}/`,
  /** Zona va tuman bo'yicha zakaz soni, sana oralig'i bilan (hujjat 69 §3). */
  chiefZoneStats: "/operator/chief/zones/stats/",
  /** Filial kesimidagi moliya (`TUZILMA_V2` §5.1). */
  chiefFinance: "/operator/chief/finance/",
  /** Kunlik sotuv jadvali (hujjat 83 §2): kuryer × mahsulot, pul, manzil — kun yoki oraliq. */
  chiefSalesSheet: "/operator/chief/report/sales-sheet/",
  /** Kuryer xizmati — bosh kuryer qo'lda yozadi (§3): `PUT {courier_id, date, amount, note}`. */
  chiefSalesSheetFee: "/operator/chief/report/sales-sheet/fee/",
  /** Sotuv jadvali Excel'i (§5) — fayl serverda yasaladi. */
  chiefSalesSheetExport: "/operator/chief/report/sales-sheet/export/",
  /** Berish rejasi (§4): qo'lida, zakazlarga kerak, yana berish kerak — Sotuv jadvalidagi «Berish kerak». */
  chiefIssuePlan: "/operator/chief/report/issue-plan/",
  /** Kuryerdan pul olish (hujjat 85 §2): skidka — `PUT {courier_id, date, amount, note?}`, `0` — o'chirish. */
  chiefSalesSheetDiscount: "/operator/chief/report/sales-sheet/discount/",
  /** «Oldim» — `POST {courier_id, date, amount, note?}`; bir kunda bir nechta (yig'iladi). */
  chiefSalesSheetReceipts: "/operator/chief/report/sales-sheet/receipts/",
  /** Click/onlayn — bosh kuryer qo'lda yozadi (hujjat 101 §1): `PUT {courier_id, date, amount, note?}`, `0` — o'chirish. */
  chiefSalesSheetOnline: "/operator/chief/report/sales-sheet/online/",
  /** «Oldim» ni bekor qilish — faqat o'sha kuni, o'zi yozgan. */
  chiefSalesSheetReceipt: (id: number) => `/operator/chief/report/sales-sheet/receipts/${id}/`,
  /**
   * «Filiallar hisoboti» (hujjat 187): kartalar (hub birinchi), filial sahifasi,
   * Excel va «Topshirdim» (faqat `settlement: own`; bekor qilish — o'sha kuni, o'zi yozgan).
   */
  chiefFilialReport: "/operator/chief/filial-report/",
  chiefFilialReportDetail: (filialId: number) => `/operator/chief/filial-report/${filialId}/`,
  chiefFilialReportExport: (filialId: number) => `/operator/chief/filial-report/${filialId}/export/`,
  chiefFilialHandovers: (filialId: number) => `/operator/chief/filial-report/${filialId}/handovers/`,
  chiefFilialHandover: (filialId: number, handoverId: number) =>
    `/operator/chief/filial-report/${filialId}/handovers/${handoverId}/`,
  /** Filial zakazlari Excel'i (hujjat 190 §3): `?kind=received|undelivered&sales_filial=2,3`. */
  chiefFilialOrdersExport: "/operator/chief/filial-report/orders/export/",
  /**
   * Birlashtirish (hujjat 188): bir mijozning zakazlari bitta manzil (`stop`) —
   * kuryer bir marta boradi. Ro'yxat, takliflar, yaratish (`courier_id` bilan
   * «Birlashtirib berish») va zakazni ajratish.
   */
  chiefStops: "/operator/chief/stops/",
  chiefStopSuggestions: "/operator/chief/stops/suggestions/",
  chiefStopOrder: (stopId: number, orderId: string) => `/operator/chief/stops/${stopId}/orders/${orderId}/`,
  /**
   * Sklad (bosh kuryerga faqat o'qish, V7/V8): `sklads/` — faqat o'z skladi,
   * `stock/` — o'z skladi omborlari va kuryerlari ombori, `couriers/` — o'z kuryerlari.
   */
  skladSklads: "/sklad/sklads/",
  skladStock: "/sklad/stock/",
  /**
   * Nazoratdagi mahsulotlar katalogi (`?tracking=on&pagination=false`, egasi 2026-12-04) — bosh
   * kuryer ekranlaridagi yagona mahsulot to'plami. Prodda bosh kuryerga hozircha `403`;
   * `tracking` filtri ishonchsiz (hujjat 170) — `stock_tracking` saytda qayta tekshiriladi.
   */
  skladItems: "/sklad/items/",
  skladCouriers: "/sklad/couriers/",
  /** Bosh kuryerga sklad holati: `sklad {id, name, regions}` yoki `null` (TZ 32 S-7, §10). */
  skladMe: "/sklad/me/",
  /** Bosh kuryer hujjati — faqat `courier_load` · `courier_return` · `adjustment` (2026-11-03 §6). */
  skladDocuments: "/sklad/documents/",
  /** Kuryer kirim so'rovlari — bosh kuryer tasdig'i (2026-11-03 §4.2). */
  chiefLoadRequests: "/operator/chief/warehouse/load-requests/",
  chiefLoadRequestApprove: (id: number) => `/operator/chief/warehouse/load-requests/${id}/approve/`,
  chiefLoadRequestReject: (id: number) => `/operator/chief/warehouse/load-requests/${id}/reject/`,
  /** Sklad soketi — `sklad_changed` (bosh kuryer boshqa skladga o'tkazildi, §11). */
  skladSocket: "/ws/sklad/",
  /** Sklad jadvali (hujjat 85 §1): hozirgi qoldiq, kunlik va davr harakati — `date_from`, `date_to`, `region`. */
  chiefSkladSheet: "/operator/chief/report/sklad-sheet/",
  /** Sklad jadvali Excel'i (§1.6) — fayl serverda yasaladi. */
  chiefSkladSheetExport: "/operator/chief/report/sklad-sheet/export/",
  /**
   * Kuryerning yo'ldagi zakazlari Excel'i (hujjat 149): `courier_id`, tumanlar bo'yicha, fayl serverda.
   * `orders/export/` emas — `orders/<id>/` (detal) bilan to'qnashadi. Prodda hali yo'q.
   */
  chiefCourierOrdersExport: "/operator/chief/report/courier-orders/export/",
  /** O'z kuryerlari baholari: qatorlar, `summary`, `by_courier` (`ILOVA_HOLAT…` §7.1). */
  chiefRatings: "/operator/chief/ratings/",
  /** Qo'lda kiritilgan tuman/shahar/qishloq (V6). */
  chiefPlaces: "/operator/chief/places/",
  /** Tumanni tahrirlash (hujjat 51). Kodda `/` bor (`fargona/qoqon_sh`) — server `<path:code>` bilan oladi. */
  chiefPlace: (code: string) => `/operator/chief/places/${code.split("/").map(encodeURIComponent).join("/")}/`,
  /**
   * Filial zakazlarini fayldan yuklash (hujjat 178-B, javob 189): yuklash (multipart),
   * tarix, ko'rib chiqish, qator tuzatish, commit (`Idempotency-Key`), bekor qilish,
   * undo va fayllar. Dopusk `orders.import_filial`; boshqa bosh kuryer yuklashi — `404`.
   */
  chiefImports: "/operator/chief/order-imports/",
  chiefImportTemplate: "/operator/chief/order-imports/template/",
  /**
   * Yuklash filiallari (hujjat 206 §3): hamma faol filial, logistikasida faol logist bo'lsa —
   * `{results: [{id, name, code, is_main, logistics {id, name}, own_logistics}]}`. Eski server — `404`.
   */
  chiefImportFilials: "/operator/chief/order-imports/filials/",
  chiefImportParserStatus: "/operator/chief/order-imports/parser-status/",
  chiefImport: (id: number) => `/operator/chief/order-imports/${id}/`,
  chiefImportRow: (id: number, row: number) => `/operator/chief/order-imports/${id}/rows/${row}/`,
  chiefImportRowsBulk: (id: number) => `/operator/chief/order-imports/${id}/rows/bulk/`,
  chiefImportCommit: (id: number) => `/operator/chief/order-imports/${id}/commit/`,
  chiefImportCancel: (id: number) => `/operator/chief/order-imports/${id}/cancel/`,
  chiefImportUndo: (id: number) => `/operator/chief/order-imports/${id}/undo/`,
  chiefImportFile: (id: number) => `/operator/chief/order-imports/${id}/file/`,
  chiefImportErrors: (id: number) => `/operator/chief/order-imports/${id}/errors/`,
  /** Mahsulot mosliklari (javob 192 §4.5): `GET ?filial_id=` (majburiy), `DELETE {id}/` → `204`. */
  chiefImportProductMap: "/operator/chief/order-imports/product-map/",
  chiefImportProductMapItem: (id: number) => `/operator/chief/order-imports/product-map/${id}/`,

  // ── Xodim sozlamalari ────────────────────────────────────────────────────
  /** Sahifa filtrlari va saqlangan to'plamlar (52-hujjat): sayt tokendan aniqlanadi (`chief`). */
  myUiPrefs: "/operator/me/ui-prefs/",
  /** O'z login/paroli (hujjat 67 §4): `GET` / `PATCH {password?, username?}`. */
  myCredentials: "/operator/me/credentials/",
  /** Mahsulotlar katalogi (filtr uchun) — do'kon ro'yxati, sahifalangan. */
  shopMedicines: "/shop/medicines/",

  // ── Logistlar bilan chat (hujjat 179, backend javobi 185) ───────────────
  // Logist saytidagi o'sha `staff-chat`: bosh kuryerga faqat o'z lichkalari ochiq (185 §3.2).
  staffChatPeers: "/staff-chat/peers/",
  staffChatLookup: "/staff-chat/lookup/",
  staffChannels: "/staff-chat/channels/",
  staffDirectChannel: "/staff-chat/channels/direct/",
  /** Kuryerlar guruhi — bosh kuryer va o'z kuryerlari (hujjat 228). */
  staffTeamChannel: "/staff-chat/channels/team/",
  staffTeamMembers: "/staff-chat/channels/team/members/",
  /** Hujjat 205 A1.3: birinchi xabar bilan lichka ochish (xabar o'tmasa kanal yaratilmaydi). */
  staffDirectMessages: "/staff-chat/channels/direct/messages/",
  staffChannel: (channelId: number) => `/staff-chat/channels/${channelId}/`,
  staffChannelMessages: (channelId: number) => `/staff-chat/channels/${channelId}/messages/`,
  staffChannelRead: (channelId: number) => `/staff-chat/channels/${channelId}/read/`,
  /** Lichkaning shaxsiy holati — `PATCH {pinned, muted, hidden, marked_unread}`. */
  staffChannelMe: (channelId: number) => `/staff-chat/channels/${channelId}/me/`,
  staffMessage: (messageId: number) => `/staff-chat/messages/${messageId}/`,
  staffMessageForward: (messageId: number) => `/staff-chat/messages/${messageId}/forward/`,
  /** Reaksiya: `POST {reaction}` qo'yadi/almashtiradi, `DELETE` olib tashlaydi (157 §5, 185 §3). */
  staffMessageReactions: (messageId: number) => `/staff-chat/messages/${messageId}/reactions/`,
  staffUnreadCount: "/staff-chat/unread-count/",
  /** Chat soketi (185 §3.4, variant a) — logist saytidagidek; nginx `/ws` ni butunlay uzatadi. */
  operatorSocket: "/ws/operator/",

  // ── «Qo'llanma» — video darsliklar (hujjat 183/184, javob 194 §3) ─────────
  // Bitta umumiy yo'l, operator tokeni bilan; kim nimani ko'rishini server hal qiladi.
  academyHome: "/academy/",
  academyLessons: "/academy/lessons/",
  academyLesson: (id: number) => `/academy/lessons/${id}/`,
  academyProgress: (id: number) => `/academy/lessons/${id}/progress/`,
  academyFeedback: (id: number) => `/academy/lessons/${id}/feedback/`,
  /** Bo'lim ochildi — menyudagi «yangi» soni nolga. */
  academySeen: "/academy/seen/",
} as const;

/**
 * Backenddan kelgan media manzilini brauzer ochadigan holga keltiradi.
 *
 * Uch xil shakl keladi:
 *   • `https://…` — tayyor, o'z holicha qaytadi (2026-09-08 dan chat
 *     fayllari `file.url` shunday keladi — unga hech narsa QO'SHILMAYDI,
 *     aks holda host ikki marta yopishib rasm yana ochilmaydi);
 *   • `http://…` — reverse proxy sxemani uzatmaganda; HTTPS sahifada
 *     mixed content sifatida bloklanadi, shuning uchun `https` ga o'giriladi;
 *   • nisbiy `/media/…` — serializer `request` kontekstisiz chaqirilganda
 *     (avatar, mahsulot rasmi kabi joylarda hali uchraydi).
 *
 * ⚠️ Nisbiy yo'l **sahifa hostiga emas, backend hostiga** bog'lanadi.
 * Ilgari u `window.location.origin` ga nisbatan ochilardi va nginx
 * `/media/` ni uzatmagan deployda Next'ning 404 sahifasi chiqardi
 * (chatdagi rasm shundan buzuq ko'ringan). `<img>`, `<video>`, `<audio>`
 * uchun boshqa hostdan yuklash CORS talab qilmaydi, ya'ni bu har qanday
 * nginx sozlamasida ishlaydi.
 */
export function resolveMediaUrl(url: string): string {
  const value = (url ?? "").trim();
  if (!value) return value;
  if (value.startsWith("https://")) return value;
  if (value.startsWith("http://")) return `https://${value.slice(7)}`;
  if (value.startsWith("//")) return `https:${value}`;
  // Mahalliy oldindan ko'rish (yuborilayotgan fayl) — tegilmaydi.
  if (value.startsWith("blob:") || value.startsWith("data:")) return value;
  return new URL(value, `https://${BACKEND_HOST}`).toString();
}

/** Bu manzillar hech qachon token yangilashni chaqirmasligi kerak. */
export function isAuthEndpoint(path: string): boolean {
  return (
    path.includes(ENDPOINTS.refresh) ||
    path.includes(ENDPOINTS.operatorLogin)
  );
}
