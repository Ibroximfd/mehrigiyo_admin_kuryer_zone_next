import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { historyParams } from "./api";
import {
  dropReasonText,
  failureHelp,
  keptReasonText,
  leadOutcomeText,
  parserStatusNote,
  readModeText,
  rowCodeColor,
  rowCodeText,
  skipCodeText,
} from "./codes";
import { createCommitKeys, isDefiniteRejection } from "./commit-key";
import {
  bulkIncludePlan,
  droppedGroups,
  duplicateNotice,
  filterCount,
  matchesFilter,
  needsDuplicateAck,
  pruneUnconfirmed,
  rowsLabel,
  secondsText,
} from "./display";
import { draftErrors, draftOf, rowPatch } from "./edit";
import { importErrorText, importFailure } from "./failure";
import {
  isBusyStatus,
  mapCommitResult,
  mapImportDetail,
  mapImportHistory,
  mapOrderImport,
  mapRowsUpdate,
  mapUndoResult,
  mapUnconfirmedRows,
  pageCount,
  withRowsUpdate,
} from "./types";
import { mapProductMappings, matchesMapping } from "./product-map";
import type { ImportRow } from "./types";
import { UPLOAD_FIELDS, uploadErrors } from "./upload-rules";

const apiError = (status: number | undefined, data: unknown, code?: string) => new ApiError("x", status, data, code);

// Javob 189 §1.4 dagi namuna qator.
const ROW_JSON = {
  row: 7,
  verdict: "warning",
  codes: ["product_guess", "amount_mismatch"],
  include: true,
  client_name: "Dilnoza Karimova",
  phone: "998901234567",
  phone_raw: "90 123 45 67",
  contact_phone: null,
  region: "toshkent_shahar",
  district: "toshkent_shahar/chilonzor",
  address_text: "Chilonzor 9-kvartal, 12-uy",
  zone: { id: 4, name: "Chilonzor" },
  items: [
    {
      raw_name: "Доктор Али чай 2та",
      product_id: 12,
      product_name: "Doctor Ali Tea",
      confidence: 0.74,
      match: "ai",
      quantity: 2,
      unit: "box",
      price: 300000,
      is_gift: false,
    },
  ],
  catalog_amount: 600000,
  file_amount: 550000,
  payable_amount: 550000,
  discount_amount: 50000,
  surcharge_amount: 0,
  payment_method: "cash",
  note: "Kechki payt",
  operator_name: "Malika",
  order_ref: "7",
  file_rows: [7],
  delivery_date: null,
  duplicate_of: null,
  same_client_open: {
    count: 1,
    orders: [{ id: "a1", order_number: "DA-184011", sales_filial: { id: 2, name: "Qo'qon 1" }, courier: null }],
  },
  raw: { A: "7", B: "Дилноза", C: "90 123 45 67" },
  state: "pending",
  skip_code: null,
  order: null,
  lead_id: null,
  duplicate_ack: false,
  amount_confirm_required: false,
};

const HEAD_JSON = {
  id: 31,
  status: "ready",
  file_name: "toshkent.xlsx",
  filial: { id: 9, name: "Toshkent 1" },
  by: { id: 12, full_name: "Фаридбек" },
  at: "2026-12-05T09:00:00Z",
  delivery_date: "2026-12-05",
  note: "",
  parser: "ai",
  parser_requested: "auto",
  ai_fallback: false,
  code: null,
  detail: null,
  rows_total: 42,
  progress: { done: 42, total: 42 },
  same_file_import: null,
  created: 0,
  skipped: 0,
  total_amount: 19100000,
  committed_at: null,
  undo: { available: false, until: null, done: false },
};

const SUMMARY_JSON = { total: 42, ok: 36, warning: 4, error: 2, duplicates: 1, included: 39, total_amount: 19100000 };

function detailWith(rows: unknown[]) {
  const detail = mapImportDetail({ ...HEAD_JSON, summary: SUMMARY_JSON, rows });
  if (!detail) throw new Error("detail");
  return detail;
}

function firstRow(): ImportRow {
  const row = detailWith([ROW_JSON]).rows[0];
  if (!row) throw new Error("row");
  return row;
}

describe("fayldan yuklash: mapperlar (javob 189 §1.3–1.4)", () => {
  it("yuklash boshi va xulosa serverdan aynan o'qiladi", () => {
    const detail = detailWith([ROW_JSON]);
    expect(detail.id).toBe(31);
    expect(detail.status).toBe("ready");
    expect(detail.filial).toEqual({ id: 9, name: "Toshkent 1" });
    expect(detail.by?.fullName).toBe("Фаридбек");
    expect(detail.parser).toBe("ai");
    expect(detail.parserRequested).toBe("auto");
    expect(detail.rowsTotal).toBe(42);
    expect(detail.progress).toEqual({ done: 42, total: 42 });
    expect(detail.totalAmount).toBe(19100000);
    expect(detail.summary).toEqual({ total: 42, ok: 36, warning: 4, error: 2, duplicates: 1, included: 39, totalAmount: 19100000, resolvedBy: null });
  });

  it("qator: hamma maydon, mahsulot mosligi va «shu mijoz» belgisi", () => {
    const row = firstRow();
    expect(row.row).toBe(7);
    expect(row.verdict).toBe("warning");
    expect(row.codes).toEqual(["product_guess", "amount_mismatch"]);
    expect(row.phone).toBe("998901234567");
    expect(row.zone).toEqual({ id: 4, name: "Chilonzor" });
    expect(row.items[0]).toEqual({
      rawName: "Доктор Али чай 2та",
      productId: 12,
      productName: "Doctor Ali Tea",
      confidence: 0.74,
      match: "ai",
      quantity: 2,
      unit: "box",
      price: 300000,
      isGift: false,
      rejectedGuess: null,
    });
    expect(row.payableAmount).toBe(550000);
    expect(row.discountAmount).toBe(50000);
    expect(row.paymentMethod).toBe("cash");
    expect(row.sameClientOpen?.orders[0]).toEqual({ id: "a1", orderNumber: "DA-184011", salesFilial: "Qo'qon 1", courier: null });
    expect(row.sameClientOpen?.otherChief).toBe(false);
    expect(row.raw).toEqual([
      ["A", "7"],
      ["B", "Дилноза"],
      ["C", "90 123 45 67"],
    ]);
    expect(row.state).toBe("pending");
  });

  it("qatorsiz yoki raqamsiz element tashlanadi, takror qator bitta bo'ladi", () => {
    const detail = detailWith([ROW_JSON, { ...ROW_JSON }, { client_name: "raqamsiz" }]);
    expect(detail.rows).toHaveLength(1);
    expect(mapOrderImport({ status: "ready" })).toBeNull();
  });

  it("notanish holat — `null`, xom matn saqlanadi; fonda faqat parsing/committing", () => {
    const head = mapOrderImport({ ...HEAD_JSON, status: "weird" });
    expect(head?.status).toBeNull();
    expect(head?.statusRaw).toBe("weird");
    expect(isBusyStatus("parsing")).toBe(true);
    expect(isBusyStatus("committing")).toBe(true);
    expect(isBusyStatus("ready")).toBe(false);
  });

  it("PATCH javobi: qator va yangi xulosa keshga qo'yiladi, tartib o'zgarmaydi", () => {
    const detail = detailWith([ROW_JSON, { ...ROW_JSON, row: 9 }]);
    const update = mapRowsUpdate({ row: { ...ROW_JSON, include: false }, summary: { ...SUMMARY_JSON, included: 38 } });
    const next = withRowsUpdate(detail, update);
    expect(next.rows.map((row) => row.row)).toEqual([7, 9]);
    expect(next.rows[0]?.include).toBe(false);
    expect(next.summary?.included).toBe(38);
  });

  it("tarix: sahifa meta-ma'lumoti serverdan", () => {
    const history = mapImportHistory({ count: 45, page: 2, page_size: 20, results: [HEAD_JSON] }, 2);
    expect(history.items).toHaveLength(1);
    expect(pageCount(history)).toBe(3);
    expect(pageCount({ count: null, pageSize: 20 })).toBe(1);
  });
});

describe("commit va undo javoblari (189 §1.6–1.7)", () => {
  it("200 — tayyor natija", () => {
    const result = mapCommitResult({
      id: 31,
      status: "committed",
      created: [{ row: 7, order_id: "o1", order_number: "DA-184512", lead_id: 9912 }],
      skipped: [{ row: 12, code: "invalid_phone" }],
      counts: { created: 40, skipped: 2 },
      total_amount: 19100000,
    });
    expect(result).toEqual({
      kind: "done",
      created: [{ row: 7, orderId: "o1", orderNumber: "DA-184512", leadId: 9912 }],
      skipped: [{ row: 12, code: "invalid_phone" }],
      counts: { created: 40, skipped: 2 },
      totalAmount: 19100000,
    });
  });

  it("202 — fonda (`committing`)", () => {
    expect(mapCommitResult({ id: 31, status: "committing" })).toEqual({ kind: "pending" });
  });

  it("fon commitidan keyin natija `GET {id}/` da", () => {
    const detail = mapImportDetail({
      ...HEAD_JSON,
      status: "committed",
      created: 1,
      skipped: 1,
      created_orders: [{ row: 7, order_id: "o1", order_number: "DA-1" }],
      skipped_rows: [{ row: 12, code: "excluded" }],
      counts: { created: 1, skipped: 1 },
    });
    expect(detail?.created).toBe(1);
    expect(detail?.createdOrders).toEqual([{ row: 7, orderId: "o1", orderNumber: "DA-1", leadId: null }]);
    expect(detail?.skippedRows).toEqual([{ row: 12, code: "excluded" }]);
  });

  it("undo: bekor qilingan va qolgan zakazlar, lid natijasi", () => {
    const result = mapUndoResult({
      cancelled: [{ row: 7, order_id: "o1", order_number: "DA-1", lead: "deleted" }],
      kept: [{ row: 9, order_id: "o2", order_number: "DA-2", reason: "courier_assigned" }],
      counts: { cancelled: 1, kept: 1 },
    });
    expect(result?.cancelled[0]).toEqual({ row: 7, orderId: "o1", orderNumber: "DA-1", lead: "deleted" });
    expect(result?.kept[0]?.reason).toBe("courier_assigned");
    expect(result?.counts).toEqual({ cancelled: 1, kept: 1 });
    expect(leadOutcomeText("deleted")).toBe("Lid o'chirildi (tarixi yo'q edi)");
    expect(leadOutcomeText("restored")).toBe("Lid avvalgi joyiga qaytdi");
    expect(leadOutcomeText(null)).toBeNull();
    expect(keptReasonText("courier_assigned")).toBe("Kuryerga berilgan — qoldi");
    expect(keptReasonText("not_open")).toBe("Yopilgan yoki natijasi bor — qoldi");
  });

  it("409 unconfirmed_rows: qatorlar va sabablari", () => {
    const parsed = mapUnconfirmedRows({ code: "unconfirmed_rows", rows: [7, 9], reasons: { "7": ["product_guess"], "9": ["amount_suspicious"] } });
    expect(parsed.rows).toEqual([7, 9]);
    expect(parsed.reasons).toEqual({ 7: ["product_guess"], 9: ["amount_suspicious"] });
    expect(mapUnconfirmedRows({ fields: { rows: [3] } }).rows).toEqual([3]);
  });
});

describe("Idempotency-Key barqarorligi (189 §1.6)", () => {
  const sequence = () => {
    let n = 0;
    return () => `key-${++n}`;
  };

  it("bitta yuklash uchun qayta urinishda o'sha kalit", () => {
    const keys = createCommitKeys(sequence());
    expect(keys.keyFor(31)).toBe("key-1");
    expect(keys.keyFor(31)).toBe("key-1");
    expect(keys.keyFor(32)).toBe("key-2");
  });

  it("tarmoq xatosi, vaqt tugashi va 5xx — kalit saqlanadi", () => {
    const keys = createCommitKeys(sequence());
    const first = keys.keyFor(31);
    keys.settle(31, new TypeError("Failed to fetch"));
    keys.settle(31, apiError(undefined, null));
    keys.settle(31, apiError(502, null));
    expect(keys.keyFor(31)).toBe(first);
  });

  it("aniq rad (4xx) — keyingi urinish yangi kalit bilan", () => {
    const keys = createCommitKeys(sequence());
    keys.keyFor(31);
    keys.settle(31, apiError(409, { code: "unconfirmed_rows" }, "unconfirmed_rows"));
    expect(keys.keyFor(31)).toBe("key-2");
    expect(isDefiniteRejection(apiError(400, null))).toBe(true);
    expect(isDefiniteRejection(apiError(500, null))).toBe(false);
  });
});

describe("xato kodlari → matn", () => {
  it("yuklash xatolari", () => {
    expect(importErrorText(apiError(415, { code: "unsupported_file" }, "unsupported_file"), "f")).toContain(".xlsx");
    expect(importErrorText(apiError(413, null), "f")).toContain("10 MB");
    expect(importErrorText(apiError(404, { code: "filial_not_found" }, "filial_not_found"), "f")).toContain("filial");
    expect(importErrorText(apiError(403, { code: "permission_denied" }, "permission_denied"), "f")).toContain("dopusk");
    expect(importErrorText(apiError(404, null), "f")).toContain("serverda hali yo'q");
  });

  it("maydonli 400 — maydon ostida", () => {
    const failure = importFailure(
      apiError(400, { code: "validation_error", fields: { note: ["Izoh juda uzun"] } }, "validation_error"),
      UPLOAD_FIELDS,
      "f",
    );
    expect(failure.message).toBeNull();
    expect(failure.fields.note).toBe("Izoh juda uzun");
  });

  it("eskirgan holat kodlari ko'rib chiqishni yangilaydi", () => {
    expect(importFailure(apiError(409, {}, "import_not_editable"), [], "f").stale).toBe(true);
    expect(importFailure(apiError(409, {}, "undo_window_closed"), [], "f").message).toContain("24 soat");
    expect(importFailure(apiError(409, {}, "import_duplicate_in_progress"), [], "f").stale).toBe(true);
  });

  it("failed sabablari: AI, shablon, o'qilmagan fayl", () => {
    const ai = failureHelp("ai_unavailable", "quota");
    expect(ai.text).toContain("AI limiti tugagan.");
    expect(ai.suggestTemplate).toBe(true);
    expect(failureHelp("template_mismatch", null).suggestTemplate).toBe(true);
    expect(failureHelp("unreadable_file", null).suggestTemplate).toBe(false);
    expect(failureHelp("rows_mismatch", null).title).toBe("Qatorlar to'liq o'qilmadi");
    expect(failureHelp("new_code", null).text).toContain("new_code");
  });

  it("qator va o'tkazish kodlari; notanish kod yo'qolmaydi", () => {
    expect(rowCodeText("amount_suspicious")).toBe("Summa shubhali — alohida tasdiqlang");
    expect(rowCodeColor("missing_phone")).toBe("var(--danger)");
    expect(rowCodeColor("same_client_open")).toBe("var(--info)");
    expect(rowCodeText("brand_new")).toBe("brand_new");
    expect(skipCodeText("excluded")).toBe("Siz chiqarib tashlagansiz");
    expect(skipCodeText("invalid_phone")).toBe("Telefon noto'g'ri");
  });

  it("AI holati izohi", () => {
    expect(parserStatusNote({ aiAvailable: true, reason: null })).toBeNull();
    expect(parserStatusNote({ aiAvailable: false, reason: "disabled" })).toContain("Serverda AI yoqilmagan.");
    expect(parserStatusNote(null)).toBeNull();
  });
});

describe("qatorni tuzatish: faqat o'zgargan maydonlar (189 §1.5)", () => {
  it("hech narsa o'zgarmasa — bo'sh tana", () => {
    const row = firstRow();
    expect(rowPatch(row, draftOf(row))).toEqual({});
  });

  it("telefon raqamlar bo'yicha solishtiriladi, mahsulot — butun ro'yxat", () => {
    const row = firstRow();
    const draft = draftOf(row);
    expect(rowPatch(row, { ...draft, phone: "998 90 123 45 67" })).toEqual({});
    const body = rowPatch(row, {
      ...draft,
      items: draft.items.map((item) => ({ ...item, productId: 15, quantity: 3 })),
      payableAmount: null,
    });
    expect(body).toEqual({
      items: [{ product_id: 15, quantity: 3, unit: "box", is_gift: false, raw_name: "Доктор Али чай 2та" }],
      payable_amount: null,
    });
  });

  it("yuborib bo'lmaydigan qiymatlar to'xtatiladi", () => {
    const draft = draftOf(firstRow());
    const errors = draftErrors(
      { ...draft, phone: "90", items: [{ ...draft.items[0]!, productId: null }] },
      { minDate: "2026-11-28", maxDate: "2027-02-03" },
    );
    expect(errors.phone).toBe("Telefon raqami to'liq emas");
    expect(errors.items).toBe("Har qatorda mahsulotni katalogdan tanlang");
  });
});

describe("yuklash formasi", () => {
  const base = { file: { name: "a.xlsx", size: 1000 }, filialId: 9, note: "", parser: "auto" as const };

  it("to'g'ri forma — xatosiz; sana so'ralmaydi (egasi, 2026-12-06)", () => {
    expect(uploadErrors(base)).toEqual({});
    expect(UPLOAD_FIELDS).not.toContain("delivery_date");
  });

  it(".xls — «.xlsx qilib saqlang»; .xlsm va boshqa tur rad", () => {
    expect(uploadErrors({ ...base, file: { name: "eski.XLS", size: 10 } }).file).toContain(".xlsx");
    expect(uploadErrors({ ...base, file: { name: "m.xlsm", size: 10 } }).file).toContain("Makrosli");
    expect(uploadErrors({ ...base, file: { name: "a.pdf", size: 10 } }).file).toBe("Faqat .xlsx yoki .csv fayl");
  });

  it("10 MB, filial, izoh uzunligi", () => {
    expect(uploadErrors({ ...base, file: { name: "a.csv", size: 11 * 1024 * 1024 } }).file).toContain("10 MB");
    expect(uploadErrors({ ...base, filialId: null }).filial_id).toBe("Filialni tanlang");
    expect(uploadErrors({ ...base, note: "x".repeat(501) }).note).toBeDefined();
  });
});

describe("ko'rib chiqish filtri", () => {
  it("filtr va chip sonlari serverning `summary` sidan", () => {
    const detail = detailWith([ROW_JSON]);
    const row = detail.rows[0]!;
    expect(matchesFilter(row, "warning", new Set())).toBe(true);
    expect(matchesFilter(row, "error", new Set())).toBe(false);
    expect(matchesFilter(row, "unconfirmed", new Set([7]))).toBe(true);
    expect(filterCount(detail.summary, "included", 0)).toBe(39);
    expect(filterCount(detail.summary, "all", 0)).toBe(42);
    expect(filterCount(null, "error", 0)).toBeUndefined();
  });

  it("tasdiqlangan qator `409` ro'yxatidan chiqadi", () => {
    const row = firstRow();
    const confirmed = { ...row, codes: ["amount_mismatch"] };
    expect([...pruneUnconfirmed(new Set([7, 9]), [confirmed])]).toEqual([9]);
    expect([...pruneUnconfirmed(new Set([7]), [row])]).toEqual([7]);
  });

  it("qator yorlig'i", () => {
    expect(rowsLabel({ row: 7, fileRows: [7] })).toBe("7-qator");
    expect(rowsLabel({ row: 7, fileRows: [7, 8, 9] })).toBe("7–9-qatorlar");
  });
});

describe("javob 197: o'qish usuli, tashlangan qatorlar, takrorlar", () => {
  it("§2: `read_mode` va `parse_seconds`; eski server yoki notanish qiymat — `null`", () => {
    const head = mapOrderImport({ ...HEAD_JSON, read_mode: "columns", parse_seconds: 6.8 });
    expect(head).toMatchObject({ readMode: "columns", parseSeconds: 6.8 });
    expect(mapOrderImport(HEAD_JSON)).toMatchObject({ readMode: null, parseSeconds: null });
    expect(mapOrderImport({ ...HEAD_JSON, read_mode: "magic", parse_seconds: "x" })).toMatchObject({ readMode: null, parseSeconds: null });
  });

  it("o'qish usuli matni: `read_mode` birinchi, eski serverda `parser`", () => {
    expect(readModeText("ai", "columns")).toBe("AI ustunlarni aniqladi, qatorlarni dastur o'qidi");
    expect(readModeText("ai", "rows")).toBe("AI o'qidi");
    expect(readModeText("ai", null)).toBe("AI o'qidi");
    expect(readModeText("template", null)).toBe("Shablon bo'yicha o'qildi");
    expect(readModeText(null, null)).toBeNull();
  });

  it("o'qish vaqti: 10 dan kam — kasr bilan, ko'p bo'lsa butun", () => {
    expect(secondsText(6.8)).toBe("6,8");
    expect(secondsText(3)).toBe("3");
    expect(secondsText(0.02)).toBe("0,1");
    expect(secondsText(74.6)).toBe("75");
  });

  it("§2 A7: `dropped_rows` — qatorsiz element tashlanadi; kalit yo'q — bo'sh", () => {
    const detail = mapImportDetail({
      ...HEAD_JSON,
      dropped_rows: [
        { row: 1, reason: "title" },
        { row: 2, reason: "header" },
        { row: 15, reason: "empty" },
        { row: 14, reason: "total" },
        { row: 16, reason: "empty" },
        { reason: "empty" },
      ],
    });
    expect(detail?.droppedRows).toHaveLength(5);
    expect(droppedGroups(detail?.droppedRows ?? [])).toEqual([
      { reason: "title", rows: [1] },
      { reason: "header", rows: [2] },
      { reason: "empty", rows: [15, 16] },
      { reason: "total", rows: [14] },
    ]);
    expect(mapImportDetail(HEAD_JSON)?.droppedRows).toEqual([]);
    expect(dropReasonText("total")).toBe("Jami qatori");
    expect(dropReasonText("new_reason")).toBe("new_reason");
  });

  it("A3: `duplicate_of_row` va serverning `include` i; A7: `client_name: null` — bo'sh ism, tuzatish buzilmaydi", () => {
    const row = detailWith([
      { ...ROW_JSON, codes: ["duplicate_in_file"], include: false, duplicate_of_row: 2, client_name: null },
    ]).rows[0]!;
    expect(row.duplicateOfRow).toBe(2);
    expect(row.include).toBe(false);
    expect(row.clientName).toBe("");
    expect(rowPatch(row, draftOf(row))).toEqual({});
    expect(firstRow().duplicateOfRow).toBeNull();
  });

  it("H3: boshqa bosh kuryerning takrori — faqat belgi, raqam ko'rinmaydi", () => {
    const foreign = { id: null, order_number: null, sales_filial: null, courier: null, own: false, other_chief: true };
    const row = detailWith([
      {
        ...ROW_JSON,
        duplicate_of: foreign,
        same_client_open: {
          count: 2,
          orders: [{ id: "a1", order_number: "DA-1", sales_filial: null, courier: null, own: true, other_chief: false }, foreign],
        },
      },
    ]).rows[0]!;
    expect(row.duplicateOf).toEqual({ kind: "other_chief" });
    expect(row.sameClientOpen).toEqual({
      count: 2,
      orders: [{ id: "a1", orderNumber: "DA-1", salesFilial: null, courier: null }],
      otherChief: true,
    });
    expect(duplicateNotice(row.duplicateOf)).toBe("Boshqa bosh kuryerda shu mijozga shu mahsulotlar bilan zakaz bor.");
  });

  it("o'z takrori (va eski server — belgisiz) raqami bilan", () => {
    const own = detailWith([{ ...ROW_JSON, duplicate_of: { id: "o9", order_number: "DA-9", own: true, other_chief: false } }]).rows[0]!;
    expect(own.duplicateOf).toEqual({ kind: "visible", order: { id: "o9", orderNumber: "DA-9" } });
    expect(duplicateNotice(own.duplicateOf)).toBe("Shu mijozga shu mahsulotlar bilan DA-9 zakaz bor.");
    const legacy = detailWith([{ ...ROW_JSON, duplicate_of: { id: "o9", order_number: "" } }]).rows[0]!;
    expect(legacy.duplicateOf).toEqual({ kind: "visible", order: { id: "o9", orderNumber: "" } });
    expect(duplicateNotice(null)).toBe("Shu mijozga shu mahsulotlar bilan zakaz bor.");
    expect(firstRow().duplicateOf).toBeNull();
  });
});

describe("javob 192: tarix holati, takrorlarni ommaviy kiritish, mosliklar", () => {
  it("tarix filtri — faqat filial va sahifa (egasi, 2026-12-06: holat va sana yo'q)", () => {
    expect(historyParams({ filialId: 4, page: 2 })).toEqual({ filial_id: 4, page: 2, page_size: 20 });
    expect(historyParams({ filialId: null, page: 1 })).toEqual({ filial_id: null, page: 1, page_size: 20 });
  });

  it("§4.4: takrorlar ham kiritiladi, tasdiq uchun soni — faqat ack siz `duplicate`", () => {
    const rows = [
      { row: 1, codes: ["duplicate"], duplicateAck: false },
      { row: 2, codes: ["duplicate"], duplicateAck: true },
      { row: 3, codes: ["duplicate_in_file"], duplicateAck: false },
      { row: 4, codes: [], duplicateAck: false },
    ];
    expect(bulkIncludePlan(rows, true)).toEqual({ rows: [1, 2, 3, 4], duplicates: 1 });
    expect(bulkIncludePlan(rows, false)).toEqual({ rows: [1, 2, 3, 4], duplicates: 0 });
    expect(needsDuplicateAck(rows[2]!)).toBe(false);
  });

  it("§4.5: moslik — yangi `product` bloki, eski `product_id`/`product_name` ham", () => {
    const [fresh, legacy] = mapProductMappings({
      results: [
        {
          id: 31,
          raw_name: " Доктор Али чай 2та ",
          product_id: 12,
          product_name: "Doctor Ali Tea",
          product: { id: 12, name: "Doctor Ali Tea" },
          unit: "piece",
          filial: { id: 6, name: "Toshkent 1" },
          created_at: "2026-12-05T08:10:00+00:00",
          updated_at: "2026-12-05T08:10:00+00:00",
          by: { id: 7, full_name: "Zoirjon Aliyev" },
        },
        { id: 32, raw_name: "Choy", product_id: 14, product_name: "Tea 2", unit: "", updated_at: "2026-12-04T10:00:00+00:00" },
        { raw_name: "id yo'q" },
      ],
    });
    expect(fresh).toMatchObject({ id: 31, rawName: "Доктор Али чай 2та", product: { id: 12, name: "Doctor Ali Tea" }, piece: true });
    expect(fresh?.by).toEqual({ id: 7, fullName: "Zoirjon Aliyev" });
    expect(fresh?.filial).toEqual({ id: 6, name: "Toshkent 1" });
    expect(legacy).toMatchObject({ id: 32, product: { id: 14, name: "Tea 2" }, piece: false, by: null, filial: null, createdAt: null });
    expect(mapProductMappings({ results: [{ raw_name: "x" }] })).toEqual([]);
    expect(mapProductMappings(null)).toEqual([]);
    expect(matchesMapping(fresh!, "чай")).toBe(true);
    expect(matchesMapping(fresh!, "tea")).toBe(true);
    expect(matchesMapping(fresh!, "kofe")).toBe(false);
  });
});
