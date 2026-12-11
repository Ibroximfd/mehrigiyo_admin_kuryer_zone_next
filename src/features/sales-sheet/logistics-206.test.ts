import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import { addCashReceipt, cashEntryBody, mapCashReceiptResult, saveCourierDiscount, saveCourierOnline } from "./api";
import {
  cashErrorText,
  editorLogistics,
  entryLogistics,
  entryTarget,
  logisticsAmountOf,
  logisticsChoiceOf,
  mapCashEntry,
  mapCourierCash,
} from "./cash";

afterEach(() => {
  vi.restoreAllMocks();
});

const QOQON = { id: 2, name: "TEST Qo'qon 1" };
const TOSHKENT = { id: 1, name: "TEST Toshkent 1" };
const TEXTS = { fallback: "Skidkani saqlab bo'lmadi", forbidden: "Bu kuryer sizga biriktirilmagan" };

/** 206 §5: kuryer o'sha kuni ikki logistika zakazini yetkazgan, `logistics_id` berilmagan. */
const CHOICE_ERROR = new ApiError(
  "Validation error",
  400,
  { code: "validation_error", fields: { logistics_id: ["Majburiy"], logistics: [QOQON, TOSHKENT] } },
  "validation_error",
);

describe("hujjat 206 §5: skidka va Click yozuvi logistika bilan", () => {
  // Test serverdagi haqiqiy shakl (2026-12-07): `cash` blokida `history` YO'Q; `note`, `set_at`, `set_by` bor.
  const setBy = { id: 4, full_name: "TEST Bosh kuryer" };
  const cash = mapCourierCash({
    discount_manual: 300_000,
    discount: {
      amount: 300_000,
      logistics: null,
      by_logistics: [
        { logistics: QOQON, amount: 100_000, note: "" },
        { logistics: TOSHKENT, amount: 200_000, note: "TEST izoh" },
        { amount: 5, note: "" },
      ],
      note: "",
      set_at: "2026-12-07T10:00:00+05:00",
      set_by: setBy,
    },
    online: {
      amount: 50_000,
      logistics: QOQON,
      by_logistics: [{ logistics: QOQON, amount: 50_000, note: "" }],
      note: "",
      set_at: "2026-12-07T10:00:00+05:00",
      set_by: setBy,
    },
  });

  it("`amount` — kuryer-kun jami (server), bo'linish logistika bilan; logistikasiz ulush tashlanadi", () => {
    expect(cash.discountEntry).toEqual({
      amount: 300_000,
      logistics: null,
      byLogistics: [
        { logistics: QOQON, amount: 100_000, note: null },
        { logistics: TOSHKENT, amount: 200_000, note: "TEST izoh" },
      ],
    });
    expect(cash.onlineEntry?.logistics).toEqual(QOQON);
  });

  it("eski server (obyekt yo'q yoki `null`) va kesimdan oldingi kun (bo'linishsiz) — tanlagichsiz", () => {
    const old = mapCourierCash({ discount_manual: 10, online_manual: 0 });
    expect(old.discountEntry).toBeNull();
    expect(old.onlineEntry).toBeNull();
    expect(mapCourierCash({ discount: null, online: null }).discountEntry).toBeNull();
    expect(entryLogistics(null)).toEqual([]);
    // 2026-12-06 (kesimdan oldin): `by_logistics: []`, `logistics: null`.
    const before = mapCashEntry({ amount: 40_000, by_logistics: [], logistics: null, note: "", set_at: "2026-12-06T18:00:00+05:00", set_by: setBy });
    expect(entryLogistics(before)).toEqual([]);
    expect(entryTarget({ choices: entryLogistics(before), chosenId: null, entry: before, total: 40_000 })).toMatchObject({ multi: false, saved: 40_000 });
  });

  it("oldindan tanlagich: yozuvdagi logistikalar; tanlangan logistika summasi — server soni", () => {
    expect(entryLogistics(cash.discountEntry).map((ref) => ref.id)).toEqual([2, 1]);
    expect(entryLogistics(cash.onlineEntry)).toEqual([QOQON]);
    expect(logisticsAmountOf(cash.discountEntry, 1)).toBe(200_000);
    expect(logisticsAmountOf(cash.discountEntry, 8)).toBeNull();
  });

  it("yagona yozuv faqat `logistics` bilan (`by_logistics` bo'sh) — tanlanganda o'sha summa, bo'sh emas", () => {
    const single = mapCashEntry({ amount: 50_000, logistics: QOQON });
    expect(logisticsAmountOf(single, QOQON.id)).toBe(50_000);
    expect(logisticsAmountOf(single, TOSHKENT.id)).toBeNull();
  });

  it("maydon: bir nechta logistikada — faqat tanlangan logistika summasi (jami emas), tanlanmaguncha jami faqat o'qish", () => {
    const choices = [QOQON, TOSHKENT];
    const base = { choices, entry: cash.discountEntry, total: 300_000 };
    expect(entryTarget({ ...base, chosenId: null })).toEqual({ multi: true, chosen: null, saved: 300_000, draftKey: "total" });
    const toshkent = entryTarget({ ...base, chosenId: TOSHKENT.id });
    expect(toshkent).toMatchObject({ multi: true, chosen: TOSHKENT, saved: 200_000 });
    // Logistika almashsa qoralama kaliti boshqa — bir logistika uchun yozilgan summa boshqasiga o'tmaydi.
    const qoqon = entryTarget({ ...base, chosenId: QOQON.id });
    expect(qoqon.saved).toBe(100_000);
    expect(new Set([toshkent.draftKey, qoqon.draftKey, "total"]).size).toBe(3);
    // Ro'yxatda yo'q tanlov — tanlanmagan.
    expect(entryTarget({ ...base, chosenId: 99 }).chosen).toBeNull();
  });

  it("maydon: bitta yoki noma'lum logistika — avvalgidek kuryer-kun jami, tanlagichsiz", () => {
    expect(entryTarget({ choices: [QOQON], chosenId: QOQON.id, entry: cash.onlineEntry, total: 50_000 })).toEqual({
      multi: false,
      chosen: null,
      saved: 50_000,
      draftKey: "total",
    });
    expect(entryTarget({ choices: [], chosenId: null, entry: null, total: 0 })).toMatchObject({ multi: false, chosen: null, saved: 0 });
  });

  it("`400` dagi `fields.logistics` — tanlov ro'yxati va tushunarli matn; boshqa xatoda `null`", () => {
    expect(logisticsChoiceOf(CHOICE_ERROR)).toEqual([QOQON, TOSHKENT]);
    expect(cashErrorText(CHOICE_ERROR, TEXTS)).toContain("logistikani tanlang");
    expect(logisticsChoiceOf(new ApiError("x", 400, { fields: { amount: ["Manfiy"] } }))).toBeNull();
    expect(logisticsChoiceOf(new ApiError("x", 403, { fields: { logistics: [QOQON] } }))).toBeNull();
    expect(cashErrorText(new ApiError("x", 400, { fields: { amount: ["Manfiy bo'lmasin"] } }), TEXTS)).toBe("Manfiy bo'lmasin");
  });

  it("tana: `logistics_id` faqat tanlanganda; `0` — o'sha logistika yozuvini o'chiradi", () => {
    const base = { courierId: 5, date: "2026-12-07", amount: 0, note: " " };
    expect(cashEntryBody({ ...base, logisticsId: null })).toEqual({ courier_id: 5, date: "2026-12-07", amount: 0 });
    expect(cashEntryBody({ ...base, logisticsId: 1 })).toEqual({ courier_id: 5, date: "2026-12-07", amount: 0, logistics_id: 1 });
  });

  it("oqim: `logistics_id` siz → 400 ro'yxat → tanlangani bilan qayta yuboriladi (skidka va Click)", async () => {
    const put = vi.spyOn(api, "put").mockRejectedValueOnce(CHOICE_ERROR).mockResolvedValueOnce({}).mockResolvedValueOnce({});
    const input = { courierId: 5, date: "2026-12-07", amount: 150_000, note: "" };

    const error = await saveCourierDiscount({ ...input, logisticsId: null }).catch((reason: unknown) => reason);
    const chosen = logisticsChoiceOf(error)?.find((ref) => ref.name === "TEST Toshkent 1");
    await saveCourierDiscount({ ...input, logisticsId: chosen?.id ?? null });
    await saveCourierOnline({ ...input, logisticsId: 2 });

    expect(put).toHaveBeenNthCalledWith(1, ENDPOINTS.chiefSalesSheetDiscount, expect.objectContaining({ json: { courier_id: 5, date: "2026-12-07", amount: 150_000 } }));
    expect(put).toHaveBeenNthCalledWith(
      2,
      ENDPOINTS.chiefSalesSheetDiscount,
      expect.objectContaining({ json: { courier_id: 5, date: "2026-12-07", amount: 150_000, logistics_id: 1 } }),
    );
    expect(put).toHaveBeenNthCalledWith(
      3,
      ENDPOINTS.chiefSalesSheetOnline,
      expect.objectContaining({ json: { courier_id: 5, date: "2026-12-07", amount: 150_000, logistics_id: 2 } }),
    );
  });
});

describe("javob 208 F1: `logistics_choices` — tanlagich oldindan", () => {
  it("javobdan o'qiladi (id tartibida, takrorsiz); kalit yo'q yoki `[]` — bo'sh", () => {
    expect(mapCourierCash({ logistics_choices: [TOSHKENT, QOQON, TOSHKENT] }).logisticsChoices).toEqual([TOSHKENT, QOQON]);
    expect(mapCourierCash({ logistics_choices: [] }).logisticsChoices).toEqual([]);
    expect(mapCourierCash({}).logisticsChoices).toEqual([]);
  });

  it("2 va ko'p — `400` kutilmasdan tanlagich; 0 yoki 1 — tanlagich yo'q", () => {
    const two = mapCourierCash({ logistics_choices: [TOSHKENT, QOQON] });
    const choices = editorLogistics(two, []);
    expect(choices).toEqual([TOSHKENT, QOQON]);
    expect(entryTarget({ choices, chosenId: null, entry: two.discountEntry, total: 0 })).toMatchObject({ multi: true, chosen: null });

    const one = mapCourierCash({ logistics_choices: [QOQON] });
    expect(entryTarget({ choices: editorLogistics(one, []), chosenId: null, entry: null, total: 0 }).multi).toBe(false);
  });

  it("server ro'yxati birinchi, keyin avvalgi `400` ro'yxati — takrorsiz", () => {
    const cash = mapCourierCash({ logistics_choices: [QOQON] });
    expect(editorLogistics(cash, [TOSHKENT, QOQON])).toEqual([QOQON, TOSHKENT]);
  });
});

describe("hujjat 206 «Qo'shimcha»: «Oldim» takrorlanmaydi", () => {
  it("`Idempotency-Key` sarlavhada; `deduplicated: true` — muvaffaqiyat", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValueOnce({ deduplicated: true }).mockResolvedValueOnce({ received: 1 });
    const input = { courierId: 5, date: "2026-12-07", amount: 500_000, note: "", idempotencyKey: "TEST-KEY", logisticsId: null };

    expect(await addCashReceipt(input)).toEqual({ deduplicated: true });
    expect(await addCashReceipt(input)).toEqual({ deduplicated: false });
    expect(post).toHaveBeenCalledWith(
      ENDPOINTS.chiefSalesSheetReceipts,
      expect.objectContaining({ headers: { "Idempotency-Key": "TEST-KEY" }, json: { courier_id: 5, date: "2026-12-07", amount: 500_000 } }),
    );
    expect(mapCashReceiptResult(null)).toEqual({ deduplicated: false });
  });
});
