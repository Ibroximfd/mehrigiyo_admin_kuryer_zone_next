import { parseDate } from "@/lib/format";
import {
  asArray,
  asBool,
  asOptionalInt,
  asOptionalNumber,
  asOptionalString,
  asRecord,
  asString,
  isRecord,
} from "@/lib/parse";

/**
 * Filial zakazlarini fayldan yuklash (hujjat 178-B, javob 189). Fayl serverda
 * o'qiladi (AI yoki qat'iy shablon), bosh kuryer ko'rib chiqadi, tuzatadi va
 * tasdiqlaydi — keyin zakazlar oddiy zakazdek yaratiladi. Hamma son va summa
 * serverdan: sayt hech narsani qo'shmaydi, ayirmaydi, sanamaydi. Kalit
 * kelmasa — `null`, ekranda «—». Sof modul.
 */

// ── Holatlar ────────────────────────────────────────────────────────────────

export const IMPORT_STATUSES = ["parsing", "ready", "committing", "committed", "failed", "cancelled"] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];

export type ParserKind = "ai" | "template";
export const PARSER_CHOICES = ["auto", "ai", "template"] as const;
export type ParserChoice = (typeof PARSER_CHOICES)[number];

export type Verdict = "ok" | "warning" | "error";
export type RowState = "pending" | "created" | "skipped" | "undone";
export type PaymentMethod = "cash" | "card" | "online";
export type ItemUnit = "box" | "piece";
export type ItemMatch = "memory" | "exact" | "ai" | "manual";

function oneOf<T extends string>(values: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (values as readonly string[]).includes(value) ? (value as T) : null;
}

export const asImportStatus = (value: unknown) => oneOf(IMPORT_STATUSES, value);
const asParserKind = (value: unknown) => oneOf<ParserKind>(["ai", "template"], value);
const asParserChoice = (value: unknown) => oneOf(PARSER_CHOICES, value);
const asVerdict = (value: unknown) => oneOf<Verdict>(["ok", "warning", "error"], value);
const asRowState = (value: unknown) => oneOf<RowState>(["pending", "created", "skipped", "undone"], value);
export const asPaymentMethod = (value: unknown) => oneOf<PaymentMethod>(["cash", "card", "online"], value);
const asItemUnit = (value: unknown) => oneOf<ItemUnit>(["box", "piece"], value);
const asItemMatch = (value: unknown) => oneOf<ItemMatch>(["memory", "exact", "ai", "manual"], value);

/** O'qish yoki commit fonda ketyapti — sayt `GET {id}/` ni 2 soniyada bir so'raydi (189 §1.1). */
export function isBusyStatus(status: ImportStatus | null): boolean {
  return status === "parsing" || status === "committing";
}

// ── Yuklash (tarix elementi va ko'rib chiqish boshi, 189 §1.3) ──────────────

export type Person = { id: number | null; fullName: string };
export type Ref = { id: number; name: string };
export type OrderRef = { id: string; orderNumber: string };

export type ImportProgress = { done: number | null; total: number | null };

export type SameFileImport = { id: number; at: Date | null; created: number | null };

export type UndoState = { available: boolean; until: Date | null; done: boolean };

export type OrderImport = {
  id: number;
  /** Notanish holat — `null` (sayt amal tugmasini chizmaydi, faqat xom nom). */
  status: ImportStatus | null;
  statusRaw: string;
  fileName: string;
  filial: Ref | null;
  by: Person | null;
  at: Date | null;
  deliveryDate: string | null;
  note: string;
  /** Qaysi yo'l bilan o'qildi; hali o'qilmagan — `null`. */
  parser: ParserKind | null;
  parserRequested: ParserChoice | null;
  /** AI ishlamadi — shablon bo'yicha o'qildi. */
  aiFallback: boolean;
  /** `failed` sababi (`ai_unavailable`, `template_mismatch`…) va AI tafsiloti (`quota|error|disabled`). */
  code: string | null;
  detail: string | null;
  rowsTotal: number | null;
  progress: ImportProgress | null;
  sameFileImport: SameFileImport | null;
  created: number | null;
  skipped: number | null;
  totalAmount: number | null;
  committedAt: Date | null;
  undo: UndoState;
};

export function mapPerson(raw: unknown): Person | null {
  if (!isRecord(raw)) return null;
  const fullName = asString(raw.full_name ?? raw.name).trim();
  const id = asOptionalInt(raw.id);
  return fullName || id !== null ? { id, fullName } : null;
}

export function mapRef(raw: unknown): Ref | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  return { id, name: asString(raw.name).trim() || `#${id}` };
}

function mapOrderRef(raw: unknown): OrderRef | null {
  if (!isRecord(raw)) return null;
  const id = asString(raw.id ?? raw.order_id).trim();
  const orderNumber = asString(raw.order_number).trim();
  return id || orderNumber ? { id, orderNumber } : null;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function isoDay(value: unknown): string | null {
  const text = asString(value);
  return ISO_DAY.test(text) ? text : null;
}

function mapProgress(raw: unknown): ImportProgress | null {
  if (!isRecord(raw)) return null;
  return { done: asOptionalInt(raw.done), total: asOptionalInt(raw.total) };
}

function mapSameFile(raw: unknown): SameFileImport | null {
  if (!isRecord(raw)) return null;
  const id = asOptionalInt(raw.id);
  if (id === null) return null;
  return { id, at: parseDate(raw.at), created: asOptionalInt(raw.created) };
}

function mapUndoState(raw: unknown): UndoState {
  const json = asRecord(raw);
  return { available: asBool(json.available), until: parseDate(json.until), done: asBool(json.done) };
}

/** Bitta yuklash — `id` siz yoki noto'g'ri bo'lsa `null` (ochib bo'lmaydi). */
export function mapOrderImport(raw: unknown): OrderImport | null {
  const json = asRecord(raw);
  const id = asOptionalInt(json.id);
  if (id === null || id <= 0) return null;
  return {
    id,
    status: asImportStatus(json.status),
    statusRaw: asString(json.status),
    fileName: asString(json.file_name).trim(),
    filial: mapRef(json.filial),
    by: mapPerson(json.by),
    at: parseDate(json.at),
    deliveryDate: isoDay(json.delivery_date),
    note: asString(json.note).trim(),
    parser: asParserKind(json.parser),
    parserRequested: asParserChoice(json.parser_requested),
    aiFallback: asBool(json.ai_fallback),
    code: asOptionalString(json.code),
    detail: asOptionalString(json.detail),
    rowsTotal: asOptionalInt(json.rows_total),
    progress: mapProgress(json.progress),
    sameFileImport: mapSameFile(json.same_file_import),
    created: countOf(json.created),
    skipped: countOf(json.skipped),
    totalAmount: asOptionalNumber(json.total_amount),
    committedAt: parseDate(json.committed_at),
    undo: mapUndoState(json.undo),
  };
}

/**
 * Tarixda `created`/`skipped` — son; commit javobida esa ro'yxat (189 §1.6).
 * Shu yerda faqat son o'qiladi — ro'yxat `CommitResult` da.
 */
function countOf(value: unknown): number | null {
  return Array.isArray(value) ? null : asOptionalInt(value);
}

// ── Ko'rib chiqish (189 §1.4) ───────────────────────────────────────────────

export type ImportSummary = {
  total: number | null;
  ok: number | null;
  warning: number | null;
  error: number | null;
  duplicates: number | null;
  included: number | null;
  totalAmount: number | null;
};

export function mapImportSummary(raw: unknown): ImportSummary | null {
  if (!isRecord(raw)) return null;
  return {
    total: asOptionalInt(raw.total),
    ok: asOptionalInt(raw.ok),
    warning: asOptionalInt(raw.warning),
    error: asOptionalInt(raw.error),
    duplicates: asOptionalInt(raw.duplicates),
    included: asOptionalInt(raw.included),
    totalAmount: asOptionalNumber(raw.total_amount),
  };
}

export type ImportItem = {
  rawName: string;
  productId: number | null;
  productName: string;
  /** AI ishonchi 0..1; `null` — server bermagan. */
  confidence: number | null;
  match: ItemMatch | null;
  quantity: number | null;
  unit: ItemUnit | null;
  price: number | null;
  isGift: boolean;
};

function mapItem(raw: unknown): ImportItem {
  const json = asRecord(raw);
  return {
    rawName: asString(json.raw_name).trim(),
    productId: asOptionalInt(json.product_id),
    productName: asString(json.product_name).trim(),
    confidence: asOptionalNumber(json.confidence),
    match: asItemMatch(json.match),
    quantity: asOptionalInt(json.quantity),
    unit: asItemUnit(json.unit),
    price: asOptionalNumber(json.price),
    isGift: asBool(json.is_gift),
  };
}

export type SameClientOrder = {
  id: string;
  orderNumber: string;
  salesFilial: string | null;
  courier: string | null;
};

export type SameClientOpen = { count: number | null; orders: SameClientOrder[] };

function mapSameClient(raw: unknown): SameClientOpen | null {
  if (!isRecord(raw)) return null;
  const orders = asArray(raw.orders).flatMap((entry) => {
    const json = asRecord(entry);
    const ref = mapOrderRef(json);
    if (!ref) return [];
    const courier = isRecord(json.courier) ? asOptionalString(json.courier.full_name ?? json.courier.name) : asOptionalString(json.courier);
    return [{ ...ref, salesFilial: mapRef(json.sales_filial)?.name ?? null, courier }];
  });
  return { count: asOptionalInt(raw.count), orders };
}

export type ImportRow = {
  /** Fayldagi birinchi qator raqami (Excel qatori) — qatorning kaliti. */
  row: number;
  verdict: Verdict | null;
  codes: string[];
  include: boolean;
  clientName: string;
  phone: string | null;
  phoneRaw: string | null;
  contactPhone: string | null;
  region: string | null;
  district: string | null;
  addressText: string;
  zone: Ref | null;
  items: ImportItem[];
  catalogAmount: number | null;
  fileAmount: number | null;
  payableAmount: number | null;
  discountAmount: number | null;
  surchargeAmount: number | null;
  paymentMethod: PaymentMethod | null;
  note: string;
  operatorName: string;
  orderRef: string;
  fileRows: number[];
  /** Qator uchun alohida sana; `null` — yuklashdagi sana. */
  deliveryDate: string | null;
  duplicateOf: OrderRef | null;
  sameClientOpen: SameClientOpen | null;
  /** Xom kataklar: ustun (yoki ustun+qator) → matn, server tartibida. */
  raw: Array<[string, string]>;
  state: RowState | null;
  skipCode: string | null;
  order: OrderRef | null;
  leadId: number | null;
  /** Bosh kuryer `duplicate` belgisini ko'rib qatorni qayta kiritgan. */
  duplicateAck: boolean;
  /** `amount_suspicious` — summa uchun aniq tasdiq tugmasi kerak. */
  amountConfirmRequired: boolean;
};

function mapRaw(raw: unknown): Array<[string, string]> {
  if (!isRecord(raw)) return [];
  return Object.entries(raw).map(([key, value]) => [key, asString(value)]);
}

export function mapImportRow(raw: unknown): ImportRow | null {
  const json = asRecord(raw);
  const row = asOptionalInt(json.row);
  if (row === null) return null;
  return {
    row,
    verdict: asVerdict(json.verdict),
    codes: asArray(json.codes)
      .map((code) => asString(code))
      .filter(Boolean),
    include: asBool(json.include),
    clientName: asString(json.client_name).trim(),
    phone: asOptionalString(json.phone),
    phoneRaw: asOptionalString(json.phone_raw),
    contactPhone: asOptionalString(json.contact_phone),
    region: asOptionalString(json.region),
    district: asOptionalString(json.district),
    addressText: asString(json.address_text).trim(),
    zone: mapRef(json.zone),
    items: asArray(json.items).map(mapItem),
    catalogAmount: asOptionalNumber(json.catalog_amount),
    fileAmount: asOptionalNumber(json.file_amount),
    payableAmount: asOptionalNumber(json.payable_amount),
    discountAmount: asOptionalNumber(json.discount_amount),
    surchargeAmount: asOptionalNumber(json.surcharge_amount),
    paymentMethod: asPaymentMethod(json.payment_method),
    note: asString(json.note).trim(),
    operatorName: asString(json.operator_name).trim(),
    orderRef: asString(json.order_ref).trim(),
    fileRows: asArray(json.file_rows)
      .map((value) => asOptionalInt(value))
      .filter((value): value is number => value !== null),
    deliveryDate: isoDay(json.delivery_date),
    duplicateOf: mapOrderRef(json.duplicate_of),
    sameClientOpen: mapSameClient(json.same_client_open),
    raw: mapRaw(json.raw),
    state: asRowState(json.state),
    skipCode: asOptionalString(json.skip_code),
    order: mapOrderRef(json.order),
    leadId: asOptionalInt(json.lead_id),
    duplicateAck: asBool(json.duplicate_ack),
    amountConfirmRequired: asBool(json.amount_confirm_required),
  };
}

export function mapImportRows(raw: unknown): ImportRow[] {
  const seen = new Set<number>();
  return asArray(raw).flatMap((entry) => {
    const row = mapImportRow(entry);
    if (!row || seen.has(row.row)) return [];
    seen.add(row.row);
    return [row];
  });
}

// ── Commit natijasi (189 §1.6) ──────────────────────────────────────────────

export type CreatedRow = { row: number; orderId: string; orderNumber: string; leadId: number | null };
export type SkippedRow = { row: number; code: string };
export type CommitCounts = { created: number | null; skipped: number | null };

function mapCreatedRows(raw: unknown): CreatedRow[] {
  return asArray(raw).flatMap((entry) => {
    const json = asRecord(entry);
    const row = asOptionalInt(json.row);
    if (row === null) return [];
    return [
      {
        row,
        orderId: asString(json.order_id ?? json.id).trim(),
        orderNumber: asString(json.order_number).trim(),
        leadId: asOptionalInt(json.lead_id),
      },
    ];
  });
}

function mapSkippedRows(raw: unknown): SkippedRow[] {
  return asArray(raw).flatMap((entry) => {
    const json = asRecord(entry);
    const row = asOptionalInt(json.row);
    if (row === null) return [];
    return [{ row, code: asString(json.code ?? json.skip_code).trim() }];
  });
}

function mapCounts(raw: unknown): CommitCounts | null {
  if (!isRecord(raw)) return null;
  return { created: asOptionalInt(raw.created), skipped: asOptionalInt(raw.skipped) };
}

/**
 * `POST commit/` javobi: `200` — tayyor natija; `202` — fonda (`status:
 * committing`), natija `GET {id}/` da. Ikkalasi tana bo'yicha ajratiladi.
 */
export type CommitResult =
  | { kind: "done"; created: CreatedRow[]; skipped: SkippedRow[]; counts: CommitCounts | null; totalAmount: number | null }
  | { kind: "pending" };

export function mapCommitResult(raw: unknown): CommitResult {
  const json = asRecord(raw);
  if (json.status === "committing") return { kind: "pending" };
  return {
    kind: "done",
    created: mapCreatedRows(json.created),
    skipped: mapSkippedRows(json.skipped),
    counts: mapCounts(json.counts),
    totalAmount: asOptionalNumber(json.total_amount),
  };
}

// ── Undo (189 §1.7) ─────────────────────────────────────────────────────────

/** Lid «avvalgi holiga»: `deleted` · `kept` · `restored` (notanish — xom matn). */
export type LeadOutcome = "deleted" | "kept" | "restored";
export const asLeadOutcome = (value: unknown) => oneOf<LeadOutcome>(["deleted", "kept", "restored"], value);

export type UndoCancelled = { row: number; orderId: string; orderNumber: string; lead: string | null };
export type UndoKept = { row: number; orderId: string; orderNumber: string; reason: string };

export type UndoResult = {
  cancelled: UndoCancelled[];
  kept: UndoKept[];
  counts: { cancelled: number | null; kept: number | null } | null;
};

function leadOf(value: unknown): string | null {
  if (isRecord(value)) return asOptionalString(value.result ?? value.outcome ?? value.state);
  return asOptionalString(value);
}

export function mapUndoResult(raw: unknown): UndoResult | null {
  if (!isRecord(raw)) return null;
  const counts = asRecord(raw.counts);
  return {
    cancelled: asArray(raw.cancelled).flatMap((entry) => {
      const json = asRecord(entry);
      const row = asOptionalInt(json.row);
      if (row === null) return [];
      return [
        {
          row,
          orderId: asString(json.order_id).trim(),
          orderNumber: asString(json.order_number).trim(),
          lead: leadOf(json.lead),
        },
      ];
    }),
    kept: asArray(raw.kept).flatMap((entry) => {
      const json = asRecord(entry);
      const row = asOptionalInt(json.row);
      if (row === null) return [];
      return [
        {
          row,
          orderId: asString(json.order_id).trim(),
          orderNumber: asString(json.order_number).trim(),
          reason: asString(json.reason).trim(),
        },
      ];
    }),
    counts: isRecord(raw.counts) ? { cancelled: asOptionalInt(counts.cancelled), kept: asOptionalInt(counts.kept) } : null,
  };
}

// ── Ko'rib chiqish to'liq javobi ────────────────────────────────────────────

export type ImportDetail = OrderImport & {
  summary: ImportSummary | null;
  rows: ImportRow[];
  /** Commitdan keyin (fon commitida ham): yaratilgan va o'tkazilgan qatorlar. */
  createdOrders: CreatedRow[];
  skippedRows: SkippedRow[];
  counts: CommitCounts | null;
  undoResult: UndoResult | null;
};

export function mapImportDetail(raw: unknown): ImportDetail | null {
  const head = mapOrderImport(raw);
  if (!head) return null;
  const json = asRecord(raw);
  return {
    ...head,
    summary: mapImportSummary(json.summary),
    rows: mapImportRows(json.rows),
    createdOrders: mapCreatedRows(json.created_orders ?? (Array.isArray(json.created) ? json.created : null)),
    skippedRows: mapSkippedRows(json.skipped_rows ?? (Array.isArray(json.skipped) ? json.skipped : null)),
    counts: mapCounts(json.counts),
    undoResult: mapUndoResult(json.undo_result),
  };
}

/** `PATCH rows/{row}/` va `rows/bulk/` javobi: qator(lar) + yangi `summary`. */
export type RowsUpdate = { rows: ImportRow[]; summary: ImportSummary | null };

export function mapRowsUpdate(raw: unknown): RowsUpdate {
  const json = asRecord(raw);
  const single = mapImportRow(json.row);
  return {
    rows: single ? [single] : mapImportRows(json.rows),
    summary: mapImportSummary(json.summary),
  };
}

/** Keshdagi ko'rib chiqishga yangilangan qatorlar va xulosa qo'yiladi (tartib o'zgarmaydi). */
export function withRowsUpdate(detail: ImportDetail, update: RowsUpdate): ImportDetail {
  if (update.rows.length === 0 && !update.summary) return detail;
  const byRow = new Map(update.rows.map((row) => [row.row, row]));
  return {
    ...detail,
    rows: detail.rows.map((row) => byRow.get(row.row) ?? row),
    summary: update.summary ?? detail.summary,
  };
}

// ── AI holati (189 §1.2) ────────────────────────────────────────────────────

export type ParserStatus = { aiAvailable: boolean; reason: string | null };

export function mapParserStatus(raw: unknown): ParserStatus {
  const json = asRecord(raw);
  return { aiAvailable: asBool(json.ai_available), reason: asOptionalString(json.reason) };
}

// ── Tarix (189 §1.3) ────────────────────────────────────────────────────────

export type ImportHistory = {
  items: OrderImport[];
  count: number | null;
  page: number;
  pageSize: number;
};

export function mapImportHistory(raw: unknown, requestedPage: number): ImportHistory {
  const json = asRecord(raw);
  const list = Array.isArray(raw) ? raw : asArray(json.results);
  return {
    items: list.map(mapOrderImport).filter((item): item is OrderImport => item !== null),
    count: asOptionalInt(json.count),
    page: asOptionalInt(json.page) ?? requestedPage,
    pageSize: asOptionalInt(json.page_size) ?? 20,
  };
}

/** Sahifalar soni — server `count` va `page_size` idan (sahifalash meta-ma'lumoti). */
export function pageCount(history: Pick<ImportHistory, "count" | "pageSize">): number {
  if (history.count === null || history.pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(history.count / history.pageSize));
}

// ── `409 unconfirmed_rows` (189 §1.6) ───────────────────────────────────────

export type UnconfirmedRows = { rows: number[]; reasons: Record<number, string[]> };

export function mapUnconfirmedRows(data: unknown): UnconfirmedRows {
  const json = asRecord(data);
  const fields = asRecord(json.fields);
  const rows = asArray(json.rows ?? fields.rows)
    .map((value) => asOptionalInt(value))
    .filter((value): value is number => value !== null);
  const reasons: Record<number, string[]> = {};
  for (const [key, value] of Object.entries(asRecord(json.reasons ?? fields.reasons))) {
    const row = Number(key);
    if (Number.isInteger(row)) {
      reasons[row] = asArray(value)
        .map((code) => asString(code))
        .filter(Boolean);
    }
  }
  return { rows, reasons };
}
