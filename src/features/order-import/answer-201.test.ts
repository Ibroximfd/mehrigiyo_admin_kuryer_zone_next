import { describe, expect, it } from "vitest";

import { readModeText, rejectedGuessText, resolvedByText } from "./codes";
import { filterCount, matchesFilter, showsFilter } from "./display";
import { mapImportDetail } from "./types";

/** Javob 201 A: logistlar Excel formati, kim hal qildi, telefon taklifi, rad etilgan AI taklifi. */

const detail = mapImportDetail({
  id: 22,
  status: "ready",
  parser: "template",
  read_mode: "chief_sheet",
  summary: { total: 3, ok: 1, warning: 1, error: 1, included: 2, total_amount: 900000, resolved_by: { code: 1, ai: 1, manual_needed: 1 } },
  rows: [
    {
      row: 3,
      verdict: "ok",
      codes: [],
      resolved_by: "code",
      ai_fields: [],
      include: true,
      phone: "998900051111",
      order_count: 1,
      items: [{ raw_name: "Райхон", product_id: 7, product_name: "Krem", match: "sheet", quantity: 2, unit: "piece", rejected_guess: null }],
    },
    {
      row: 4,
      verdict: "warning",
      codes: ["district_unknown"],
      resolved_by: "ai",
      ai_fields: ["district"],
      include: true,
      phone: "998900051112",
      order_count: 2,
      items: [],
    },
    {
      row: 5,
      verdict: "error",
      codes: ["invalid_phone", "product_unknown"],
      resolved_by: "manual_needed",
      ai_fields: [],
      include: false,
      phone: null,
      phone_raw: "996555000000",
      phone_suggestion: "998900051113",
      items: [
        {
          raw_name: "Noma'lum",
          product_id: null,
          match: null,
          rejected_guess: { product_id: 9, confidence: 0.93, reason: "price_mismatch", file_unit_price: 50000, catalog_price: 200000 },
        },
      ],
    },
  ],
});

describe("201 A — fayl importi", () => {
  it("yangi kalitlar o'qiladi, eski serverda — `null`/bo'sh", () => {
    expect(detail?.readMode).toBe("chief_sheet");
    expect(readModeText(detail?.parser ?? null, detail?.readMode ?? null)).toContain("Excel");
    expect(detail?.summary?.resolvedBy).toEqual({ code: 1, ai: 1, manualNeeded: 1 });
    const [code, ai, manual] = detail?.rows ?? [];
    expect(code?.resolvedBy).toBe("code");
    expect(code?.items[0]?.match).toBe("sheet");
    expect(ai?.aiFields).toEqual(["district"]);
    expect(ai?.orderCount).toBe(2);
    expect(manual?.phoneSuggestion).toBe("998900051113");
    expect(manual?.items[0]?.rejectedGuess).toEqual({
      productId: 9,
      confidence: 0.93,
      reason: "price_mismatch",
      fileUnitPrice: 50000,
      catalogPrice: 200000,
    });

    const old = mapImportDetail({ id: 1, summary: { total: 1 }, rows: [{ row: 2, items: [{ raw_name: "x" }] }] });
    expect(old?.summary?.resolvedBy).toBeNull();
    expect(old?.rows[0]?.resolvedBy).toBeNull();
    expect(old?.rows[0]?.aiFields).toEqual([]);
    expect(old?.rows[0]?.phoneSuggestion).toBeNull();
    expect(old?.rows[0]?.items[0]?.rejectedGuess).toBeNull();
  });

  it("belgi matni: AI maydonlari bilan, qolgani — qisqa", () => {
    expect(resolvedByText("ai", ["district", "district", "product"])).toBe("AI aniqladi: tuman, mahsulot");
    expect(resolvedByText("ai", [])).toBe("AI aniqladi");
    expect(resolvedByText("manual_needed", ["district"])).toBe("Ko'rib chiqing");
    expect(resolvedByText("ai", ["phone"])).toBe("AI aniqladi: phone");
  });

  it("rad etilgan AI taklifi matni", () => {
    const guess = { productId: 9, confidence: 0.9, fileUnitPrice: 1, catalogPrice: 2 };
    expect(rejectedGuessText({ ...guess, reason: "price_mismatch" })).toBe("AI taklif qildi, lekin narx mos emas");
    expect(rejectedGuessText({ ...guess, reason: "other_reason" })).toContain("other_reason");
  });

  it("«Ko'rib chiqing» filtri: server soni, faqat shunday qator bo'lsa", () => {
    const summary = detail?.summary ?? null;
    expect(showsFilter("manual", summary, 0)).toBe(true);
    expect(filterCount(summary, "manual", 0)).toBe(1);
    expect(detail?.rows.filter((row) => matchesFilter(row, "manual", new Set())).map((row) => row.row)).toEqual([5]);
    const noManual = summary ? { ...summary, resolvedBy: { code: 3, ai: 0, manualNeeded: 0 } } : null;
    expect(showsFilter("manual", noManual, 0)).toBe(false);
    expect(showsFilter("manual", null, 0)).toBe(false);
    expect(showsFilter("unconfirmed", summary, 0)).toBe(false);
    expect(showsFilter("all", null, 0)).toBe(true);
  });
});
