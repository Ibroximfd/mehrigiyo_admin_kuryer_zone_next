import { fieldErrors } from "@/features/chief/order-action-rules";
import { ApiError, errorMessage } from "@/lib/api-client";
import { isEndpointMissing } from "@/lib/api-availability";
import { parseDate } from "@/lib/format";
import { mapLogisticsList, mapLogisticsRef, mergeLogistics } from "@/lib/logistics";
import type { LogisticsRef } from "@/lib/logistics";
import { asArray, asInt, asOptionalBool, asOptionalNumber, asOptionalString, asRecord, asString, isRecord } from "@/lib/parse";

/**
 * Kuryerdan pul olish (hujjat 85 §2) — `sales-sheet` javobidagi har kuryer va
 * `totals` dagi `cash` bloki. Hisob faqat serverda:
 * `due_total = sales − online − discount − fee_deducted + opening_debt` (sovg'a sotuvga kirmaydi:
 * `gift_in_sales: false`), onlayn va skidka — tizimdagi + bosh kuryer qo'lda yozgani,
 * `closing_debt = due_total − received`; kam olingan pul ertaga `opening_debt`
 * bo'lib o'tadi. Frontend qo'shmaydi va ayirmaydi — kelmagan maydon ekranda «—».
 *
 * Hujjat 155 (egasi, 2026-12-01): kuryer xizmati topshiradigan puldan yana
 * AYIRILADI — «topshirish kerak = umumiy sotuv − Click − skidka − xizmat».
 * `fee_deducted` — xizmatning ayirilgan qismi: odatda `fee_amount` ga teng;
 * 28–30.11 kunlarida 0 (javob 140 §5 qoidasi faqat o'sha kunlarda qolgan).
 * Bosh kuryer ↔ kuryer qarz zanjiri 01.12 dan noldan (`since`).
 *
 * Javob 176 §1, §5 (egasi, 2026-12-05): kartaga o'tkazilgan pul (`card_amount`)
 * bosh kuryerning kartasiga tushadi — kuryer uni topshirmaydi, qarziga kirmaydi:
 * `due_total = sales − online − card − discount − fee_deducted + opening_debt`.
 * Bu ham faqat serverda; `SPLIT_PAYMENT_FROM` dan oldingi kunlarda karta
 * avvalgidek naqd ichida (server shunday beradi).
 */

/** «Oldim» yozuvi — bir kunda bir nechta bo'lishi mumkin, serverda yig'iladi. */
export type CashReceipt = {
  id: number;
  amount: number | null;
  at: Date | null;
  /** Kim yozgan (bosh kuryer). */
  byName: string | null;
  note: string;
  /** Server aytsa (`can_delete`) — o'sha; aytmasa `null`, qoida «faqat o'sha kuni» (`cash-view`). */
  canDelete: boolean | null;
};

/** Bitta logistika ulushi (206 §5, `by_logistics[]`) — server soni. */
export type LogisticsAmount = { logistics: LogisticsRef; amount: number | null; note: string | null };

/**
 * Bosh kuryer yozgan skidka yoki qo'lda Click (`cash.discount`, `cash.online`,
 * 206 §5). 07.12 dan har yozuv bitta LOGISTIKAGA tegishli: bir kuryer + kun +
 * logistika = bitta yozuv. `amount` — kuryer-kun JAMI (server; sayt qo'shmaydi),
 * `byLogistics` — logistikalar bo'yicha bo'linish (eski logistikasiz yozuv kirmaydi).
 * Tarix (`history[]`) jadval `cash` blokida kelmaydi — faqat `GET …/discount/`
 * javobining ildizida (test server, 2026-12-07); sayt uni so'ramaydi.
 */
export type CashEntry = {
  amount: number | null;
  /** Yozuv bitta bo'lsa — uning logistikasi; aks holda `null`. */
  logistics: LogisticsRef | null;
  byLogistics: LogisticsAmount[];
};

/**
 * Hamma pul maydoni `number | null`: server bermagan maydon ekranda «—» —
 * hech qachon o'ylab topilgan `0` emas (egasi, 2026-11-18: bu haqiqiy pul).
 */
export type CourierCash = {
  /** Umumiy sotuv — sovg'a qatorlari ham katalog narxida (shuning uchun sovg'a ayiriladi). */
  salesAmount: number | null;
  /** Onlayn jami: tizimdagi (ilovada oldindan) + bosh kuryer qo'lda yozgan Click. */
  onlineAmount: number | null;
  /** Tizim bilgan onlayn to'lov; server ajratmasa `null`. */
  onlineSystem: number | null;
  /**
   * Bosh kuryer qo'lda yozgan Click/onlayn (egasi, 2026-11-20; hujjat 101 §1) —
   * maydonda tahrirlanadigan qiymat. Server `online_manual` bermaguncha `null`:
   * maydon chiqmaydi, tizim summasi o'qish uchun ko'rinadi.
   */
  onlineManual: number | null;
  /**
   * Kartaga o'tkazma (javob 176) — kuryer eshikda belgilagani, bosh kuryer
   * kartasiga tushgan; «Topshirishi kerak»dan server ayiradi. Kalit kelmasa
   * (176 dan oldingi server) — `null`: «Karta» ustuni chizilmaydi (`hasCardColumn`).
   */
  cardAmount: number | null;
  /** Skidka jami: tizimdagi (ball) + bosh kuryer yozgani. */
  discountAmount: number | null;
  /** Tizimdagi chegirma; server ajratmasa `null`. */
  discountSystem: number | null;
  /**
   * Bosh kuryer yozgan skidka — maydonda tahrirlanadigan qiymat. Server ajratmasa
   * (`discount_system` ham yo'q) butun skidka shu; tizim qismi bor-u qo'lda yozilgani
   * kelmasa — noma'lum (`null`), maydon chiqmaydi: noto'g'ri son tahrirga qo'yilmasin.
   */
  discountManual: number | null;
  giftAmount: number | null;
  /** Kuryer xizmati (hujjat 83 §3) — bosh kuryer yozgani. */
  feeAmount: number | null;
  /** Xizmatning topshiradigan puldan ayirilgan qismi (hujjat 155); kalit yo'q — `null`. */
  feeDeducted: number | null;
  /** O'tgan kunlardan qolgan qarz; oraliqda — davr boshidagi. */
  openingDebt: number | null;
  /** Olinishi kerak. */
  dueTotal: number | null;
  received: number | null;
  /** Qarz (ertaga o'tadi). */
  closingDebt: number | null;
  receipts: CashReceipt[];
  /**
   * Pul zanjiri shu kundan (javob 104 §5; hujjat 155 — 01.12 dan noldan). Undan oldingi
   * kunga Click, skidka va «Oldim» yozilmaydi (server `400`). Server odatda
   * faqat `totals.cash` da beradi; yo'q — `null`.
   */
  since: string | null;
  /** Skidka yozuvi va uning logistikalar bo'linishi (206 §5); obyekt kelmasa — `null`. */
  discountEntry: CashEntry | null;
  /** Qo'lda Click yozuvi (206 §5); obyekt kelmasa — `null`. */
  onlineEntry: CashEntry | null;
  /**
   * Kuryer shu kun (davr)da zakazini yetkazgan logistikalar (javob 208 F1,
   * `logistics_choices`) — `400 fields.logistics` bilan aynan bir xil to'plam,
   * id tartibida. Ikkita va ko'p bo'lsa skidka/Click maydonida tanlagich
   * oldindan chiqadi. Kalit kelmasa yoki kesimdan oldingi kun — `[]`.
   */
  logisticsChoices: LogisticsRef[];
};

function mapLogisticsAmount(raw: unknown): LogisticsAmount | null {
  const json = asRecord(raw);
  const logistics = mapLogisticsRef(json.logistics);
  return logistics ? { logistics, amount: asOptionalNumber(json.amount), note: asOptionalString(json.note) } : null;
}

/** `discount` / `online` obyekti; `null` yoki obyekt emas (eski server) — `null`. */
export function mapCashEntry(raw: unknown): CashEntry | null {
  if (!isRecord(raw)) return null;
  return {
    amount: asOptionalNumber(raw.amount),
    logistics: mapLogisticsRef(raw.logistics),
    byLogistics: asArray(raw.by_logistics)
      .map(mapLogisticsAmount)
      .filter((part): part is LogisticsAmount => part !== null),
  };
}

/** Yozuvdagi logistikalar — oldindan tanlagich uchun (`by_logistics` va yagona `logistics`). */
export function entryLogistics(entry: CashEntry | null): LogisticsRef[] {
  if (!entry) return [];
  const refs = entry.byLogistics.map((part) => part.logistics);
  return entry.logistics && !refs.some((ref) => ref.id === entry.logistics?.id) ? [...refs, entry.logistics] : refs;
}

/**
 * Skidka/Click maydonidagi logistika tanlovi. Birinchi — serverning
 * `logistics_choices` (javob 208 F1, id tartibida), keyin avvalgi `400`
 * ro'yxati (`known`) va yozuvlardagi logistikalar — takrorsiz. Ikkala maydon
 * (skidka, Click) bir kuryer-kun logistikalarini bo'lishadi.
 */
export function editorLogistics(cash: Pick<CourierCash, "logisticsChoices" | "discountEntry" | "onlineEntry">, known: readonly LogisticsRef[]): LogisticsRef[] {
  return mergeLogistics(cash.logisticsChoices, known, entryLogistics(cash.discountEntry), entryLogistics(cash.onlineEntry));
}

/**
 * Tanlangan logistika yozuvi summasi (server soni); yozuv yo'q — `null`. Server
 * yagona yozuvni faqat `logistics` bilan bersa (`by_logistics` bo'sh) — o'sha
 * yozuv summasi `amount`: maydon bo'sh ko'rinib, yozuv ustiga yozib yuborilmasin.
 */
export function logisticsAmountOf(entry: CashEntry | null, logisticsId: number): number | null {
  if (!entry) return null;
  const part = entry.byLogistics.find((item) => item.logistics.id === logisticsId);
  if (part) return part.amount;
  return entry.byLogistics.length === 0 && entry.logistics?.id === logisticsId ? entry.amount : null;
}

/**
 * Skidka/Click maydoni nimani tahrirlaydi (206 §5). Logistikalar ikkita va ko'p —
 * faqat tanlangan logistika yozuvi: maydon uning server summasini ko'rsatadi va
 * `logistics_id` bilan yuboriladi; tanlanmaguncha yozib bo'lmaydi (jami — faqat
 * o'qish). Bitta yoki noma'lum — avvalgidek kuryer-kun jami, `logistics_id` siz
 * (server o'zi tanlaydi yoki `400` bilan ro'yxat beradi). `draftKey` — maydon
 * qoralamasi shu kalitga bog'liq: logistika almashsa qoralama tashlanadi (bir
 * logistika yoki jami uchun yozilgan summa boshqa logistika yozuviga tushmasin).
 */
export type EntryTarget = { multi: boolean; chosen: LogisticsRef | null; saved: number | null; draftKey: string };

export function entryTarget(input: {
  choices: readonly LogisticsRef[];
  chosenId: number | null;
  entry: CashEntry | null;
  total: number;
}): EntryTarget {
  const multi = input.choices.length >= 2;
  const chosen = multi ? (input.choices.find((choice) => choice.id === input.chosenId) ?? null) : null;
  return {
    multi,
    chosen,
    saved: chosen ? logisticsAmountOf(input.entry, chosen.id) : input.total,
    draftKey: chosen ? `logistics-${chosen.id}` : "total",
  };
}

function mapReceipt(raw: unknown): CashReceipt | null {
  const json = asRecord(raw);
  const id = asInt(json.id, -1);
  if (id < 0) return null;
  return {
    id,
    amount: asOptionalNumber(json.amount),
    at: parseDate(json.at ?? json.created_at),
    byName: asOptionalString(asRecord(json.by).full_name),
    note: asString(json.note),
    canDelete: asOptionalBool(json.can_delete),
  };
}

export function mapCourierCash(raw: unknown): CourierCash {
  const json = asRecord(raw);
  const discountAmount = asOptionalNumber(json.discount_amount);
  const discountSystem = asOptionalNumber(json.discount_system);
  return {
    salesAmount: asOptionalNumber(json.sales_amount),
    onlineAmount: asOptionalNumber(json.online_amount),
    onlineSystem: asOptionalNumber(json.online_system),
    onlineManual: asOptionalNumber(json.online_manual),
    cardAmount: asOptionalNumber(json.card_amount),
    discountAmount,
    discountSystem,
    discountManual: asOptionalNumber(json.discount_manual) ?? (discountSystem === null ? discountAmount : null),
    giftAmount: asOptionalNumber(json.gift_amount),
    feeAmount: asOptionalNumber(json.fee_amount),
    feeDeducted: asOptionalNumber(json.fee_deducted),
    openingDebt: asOptionalNumber(json.opening_debt),
    dueTotal: asOptionalNumber(json.due_total),
    received: asOptionalNumber(json.received),
    closingDebt: asOptionalNumber(json.closing_debt),
    receipts: asArray(json.receipts)
      .map(mapReceipt)
      .filter((receipt): receipt is CashReceipt => receipt !== null),
    since: asOptionalString(json.since),
    discountEntry: mapCashEntry(json.discount),
    onlineEntry: mapCashEntry(json.online),
    logisticsChoices: mapLogisticsList(json.logistics_choices),
  };
}

/** Blok yo'q (server hali chiqarmagan) — `null`: pul kataklari «—», jadval yiqilmaydi. */
export function mapOptionalCash(raw: unknown): CourierCash | null {
  return isRecord(raw) ? mapCourierCash(raw) : null;
}

const LOGISTICS_REQUIRED = "Kuryer bu kuni bir nechta logistika zakazini yetkazgan — logistikani tanlang";

/**
 * Skidka/Click `400 validation_error` dagi tanlov ro'yxati (206 §5,
 * `fields.logistics = [{id, name}]`): `logistics_id` berilmagan yoki ro'yxatda
 * yo'q. Boshqa xato — `null`.
 */
export function logisticsChoiceOf(error: unknown): LogisticsRef[] | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  const list = mapLogisticsList(asRecord(asRecord(error.data).fields).logistics);
  return list.length > 0 ? list : null;
}

/**
 * Skidka, «Oldim» va bekor qilish xatosi — maydon ostida yoki oynada: `400` da
 * serverning maydon matni, `404` da sabab, `403` da `forbidden` (amalga qarab
 * farq qiladi); qolgani umumiy matn (`fallback`).
 */
export function cashErrorText(error: unknown, texts: { fallback: string; forbidden: string }): string {
  if (error instanceof ApiError) {
    // 206 §5: kuryer bu kuni bir nechta logistika zakazini yetkazgan — tanlov kerak.
    if (logisticsChoiceOf(error) || fieldErrors(error.data, ["logistics_id"] as const).logistics_id) return LOGISTICS_REQUIRED;
    const fields = fieldErrors(error.data, ["amount", "date", "courier_id", "note"] as const);
    const field = fields.amount ?? fields.date ?? fields.courier_id ?? fields.note;
    if (field) return field;
    if (isEndpointMissing(error)) return "Bu amal serverda hali yoqilmagan";
    if (error.code === "courier_not_found") return "Kuryer topilmadi — jadvalni yangilang";
    if (error.status === 404) return "Yozuv topilmadi — jadvalni yangilang";
    if (error.status === 403) return texts.forbidden;
  }
  return errorMessage(error, texts.fallback);
}
