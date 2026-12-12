/**
 * TanStack Query kalitlari bitta joyda.
 *
 * Kalit — bu kesh manzili. Filtrlar kalit ichida bo'lgani uchun har bir
 * kombinatsiya alohida keshlanadi va "eskirgan javob" muammosi o'z-o'zidan
 * yo'qoladi.
 *
 * Har bir bo'lim o'z ildiz kalitiga ega — `invalidateQueries({queryKey: ...})`
 * bilan butun bo'limni bir zarbada yangilash mumkin.
 */
export const queryKeys = {
  /** Viloyat + tumanlar lug'ati — 1 soat yangi. */
  metaRegions: ["meta", "regions"] as const,

  // ── Bosh kuryer ──────────────────────────────────────────────────────────
  chief: ["chief"] as const,
  chiefMe: ["chief", "me"] as const,
  /** Hamma zakaz ro'yxatlari (har filtr) — `chiefOrders` ning ildizi. */
  chiefOrderLists: ["chief", "orders"] as const,
  chiefOrders: (filters: Record<string, unknown>) => ["chief", "orders", filters] as const,
  /** Mahsulot/summa/tartib filtri — ro'yxat to'liq (shu ham `chiefOrderLists` ostida). */
  /** Mahsulotlar katalogi (filtr) — kam o'zgaradi. */
  productOptions: ["catalog", "products"] as const,
  /** Nazoratdagi mahsulotlar (`sklad/items/?tracking=on`) — har ekrandagi yagona mahsulot to'plami. */
  trackedProducts: ["catalog", "tracked"] as const,
  /** Hamma zakaz detallari — `chiefOrderDetail` ning ildizi. */
  chiefOrderDetails: ["chief", "order"] as const,
  chiefOrderDetail: (orderId: string) => ["chief", "order", orderId] as const,
  /**
   * Faol shoshilinch zakazlar (hujjat 123 §4.1) — `chief` ostida: kuryerga berish,
   * qaytarish kabi har amaldan keyin ro'yxatlar bilan birga yangilanadi.
   */
  chiefUrgent: ["chief", "urgent"] as const,
  /** Avto-taqsimlash rejasi — har ochilishda yangidan. */
  chiefAutoAssignPreview: (filters: Record<string, unknown>) => ["chief", "auto-assign-preview", filters] as const,
  chiefFilials: ["chief", "filials"] as const,
  /** «Markaz» filtri ro'yxati (136-javob §2). */
  chiefSalesCenters: ["chief", "sales-centers"] as const,
  chiefCandidates: (orderId: string) => ["chief", "candidates", orderId] as const,
  chiefCouriers: ["chief", "couriers"] as const,
  /** Kuryer login/paroli — keshda saqlanmaydi (`gcTime: 0`). */
  chiefCourierCredentials: (courierId: number) => ["chief", "courier-credentials", courierId] as const,
  /** O'z login/paroli. */
  myCredentials: ["me", "credentials"] as const,
  chiefZones: ["chief", "zones"] as const,
  /** Zonaga qo'shilgan tumanlarning boshqa kuryerdagi ochiq zakazlari (2026-11-30). */
  chiefZonePull: (zoneId: number, districts: readonly string[]) => ["chief", "zone-pull", zoneId, districts] as const,
  /** Zona/tuman zakaz sonlari — sana oralig'i bo'yicha. */
  chiefZoneStats: (from: string, to: string) => ["chief", "zone-stats", from, to] as const,
  /** Sklad: o'z skladi va kuryerlari ombori (`sklad_changed` da butunlay tashlanadi). */
  chiefSklad: ["chief", "sklad"] as const,
  chiefLoadRequests: (status: string) => ["chief", "sklad", "load-requests", status] as const,
  /** Sklad jadvali (hujjat 85 §1) — `chiefSklad` ostida: kuryerga mol berilsa yoki so'rov tasdiqlansa qoldiq ham yangilanadi. */
  chiefSkladSheet: (params: Record<string, unknown>) => ["chief", "sklad", "sheet", params] as const,
  /** Kuryer baholari — filtr va sahifa bo'yicha (kuryerlar sahifasi filtrsiz 1-sahifani bo'lishadi). */
  chiefRatings: (filters: Record<string, unknown>) => ["chief", "ratings", filters] as const,
  /** Moliya va hisobot (davr bo'yicha). */
  chiefReport: (range: { from: string; to: string }) => ["chief", "report", range] as const,
  /** Sotuv jadvali (hujjat 83) — ildiz: kuryer xizmati, skidka, Click, «Oldim» yoki kuryerga mol berilsa hamma davr qayta so'raladi. */
  chiefSalesSheets: ["chief", "sales-sheet"] as const,
  chiefSalesSheet: (params: Record<string, unknown>) => ["chief", "sales-sheet", params] as const,
  /**
   * Kuryer-kun logistikalari (206 §5) — skidka/Click `400` dagi tanlov ro'yxati eslab qolinadi
   * (serverdan so'ralmaydi). Ildizi `sales-sheet` emas: jadval yangilanganda o'chib ketmasin.
   * `scope` — server tanlovi har yozuvda boshqa (234-A §2.3): `entry` — skidka va Click,
   * `fee` — xizmat, `receipt` — «Oldim» (qarzi bor filial ham).
   */
  chiefCourierDayLogistics: (courierId: number, date: string, scope: "entry" | "fee" | "receipt" = "entry") =>
    ["chief", "courier-day-logistics", courierId, date, scope] as const,
  /** Berish rejasi — `chiefSklad` ostida: kuryerga mol berilsa (sklad hujjati) reja ham yangilanadi. */
  chiefIssuePlan: (date: string) => ["chief", "sklad", "issue-plan", date] as const,
  /** «Filiallar hisoboti» (hujjat 187) — ildiz: «Topshirdim» yozilsa yoki bekor qilinsa kartalar ham, sahifa ham yangilanadi. */
  chiefFilialReports: ["chief", "filial-report"] as const,
  chiefFilialReport: (range: { from: string; to: string }) => ["chief", "filial-report", "cards", range] as const,
  chiefFilialDetail: (filialId: number, range: { from: string; to: string }) =>
    ["chief", "filial-report", "detail", filialId, range] as const,
  /** Son bosilganda ochiladigan zakazlar ro'yxati — `chief/orders/` ning aynan 187 §3 parametrlari. */
  chiefFilialDrill: (params: Record<string, unknown>) => ["chief", "filial-report", "drill", params] as const,
  /**
   * Birlashtirish (hujjat 188) — `chief` ostida: zakaz berilsa yoki olinsa takliflar ham qayta
   * so'raladi (bosh kuryerga WS hodisasi yo'q, §7).
   */
  chiefStops: ["chief", "stops"] as const,
  chiefStopList: (params: Record<string, unknown>) => ["chief", "stops", "list", params] as const,
  chiefStopSuggestions: (date: string) => ["chief", "stops", "suggestions", date] as const,
  /**
   * Kuryer almashish (hujjat 203 §7) — ildiz: soket hodisasida ro'yxat ham, menyudagi son
   * (`pending_count`, faqat serverdan) ham bir zarbada qayta so'raladi.
   */
  chiefCourierTransfers: ["chief", "courier-transfers"] as const,
  chiefCourierTransferList: (params: Record<string, unknown>) => ["chief", "courier-transfers", "list", params] as const,
  chiefCourierTransferCount: ["chief", "courier-transfers", "count"] as const,

  // ── Logistlar bilan chat (hujjat 185) — soket qayta ulanganda ildiz bo'yicha yangilanadi ──
  staffChat: ["staff-chat"] as const,
  staffChatPeers: ["staff-chat", "peers"] as const,
  /** Chat imkoniyatlari (`features`, 235-F §4.4). */
  staffChatFeatures: ["staff-chat", "features"] as const,
  staffChatUnread: ["staff-chat", "unread"] as const,
  /** Kuryerlar guruhi (hujjat 228). */
  staffChatTeam: ["staff-chat", "team"] as const,
  staffChatTeamMembers: ["staff-chat", "team-members"] as const,
  staffChatChannel: (channelId: number) => ["staff-chat", "channel", channelId] as const,
  staffChatMessages: (channelId: number) => ["staff-chat", "messages", channelId] as const,
  /** Raqam/telefon qidiruvi — `staff-chat` ostida emas: soket uni yangilamaydi. */
  staffChatLookup: (type: "order_number" | "phone", value: string) => ["chat-lookup", type, value] as const,

  // ── Fayldan yuklash (hujjat 178-B, javob 189) — ildiz bo'yicha: commit/undo dan keyin tarix ham yangilanadi ──
  chiefImports: ["chief", "imports"] as const,
  chiefImportList: (filters: Record<string, unknown>) => ["chief", "imports", "list", filters] as const,
  chiefImport: (id: number) => ["chief", "imports", "detail", id] as const,
  /** Yuklashdan yaratilgan zakazlar (`chief/orders/?import_id=`). */
  chiefImportOrders: (id: number, page: number) => ["chief", "imports", "orders", id, page] as const,
  /** AI holati — yuklash oynasi ochilganda (kesh qisqa). */
  chiefImportParserStatus: ["chief", "imports", "parser-status"] as const,
  /** Yuklash filiallari va ularning logistikasi (hujjat 206 §3) — kam o'zgaradi. */
  chiefImportFilials: ["chief", "imports", "filials"] as const,
  /** Mahsulot mosliklari — filial bo'yicha (javob 192 §4.5). */
  chiefImportProductMap: (filialId: number) => ["chief", "imports", "product-map", filialId] as const,
};

/** «Qo'llanma» (javob 194) — soket hodisasi `academy` ildizini yangilaydi. */
export const academyKeys = {
  all: ["academy"] as const,
  home: ["academy", "home"] as const,
  /** Barcha dars ro'yxatlari — belgilar yangilanganda birga eskiradi. */
  lessonLists: ["academy", "lessons"] as const,
  lessons: (params: Record<string, unknown>) => ["academy", "lessons", params] as const,
  lesson: (id: number) => ["academy", "lesson", id] as const,
};
