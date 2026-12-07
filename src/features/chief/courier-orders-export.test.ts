import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";
import { saveBlob } from "@/lib/save-file";

import { downloadCourierOrdersExcel, fetchChiefOrders, fetchCourierOrdersPdf } from "./api";
import type { ChiefOrdersQuery } from "./api";
import { asCourierOrdersPdf, courierExportNotice, ordersFileName } from "./courier-orders-export";

vi.mock("@/lib/save-file", () => ({ saveBlob: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(saveBlob).mockClear();
});

/** Ro'yxatdagi kabi filtr: kuryer, sana, holat, qidiruv, tartib (hujjat 213 misollari). */
const COURIER_QUERY: ChiefOrdersQuery = { scope: "active", courierId: 17 };
const FILTERED_QUERY: ChiefOrdersQuery = {
  scope: "delivered",
  courierId: 35,
  from: "2026-12-07",
  to: "2026-12-07",
  q: " 936784111 ",
  ordering: "-shipped_at",
  productIds: [3, 5],
  productMatch: "all",
  districtFilter: "no_zone",
};

describe("ordersFileName (hujjat 149 §E4, 213)", () => {
  it("server nom bermasa — kuryer id si va kun; kuryersiz — «zakazlar»", () => {
    expect(ordersFileName(17, "2026-11-30")).toBe("kuryer_17_2026-11-30.xlsx");
    expect(ordersFileName(null, "2026-12-08")).toBe("zakazlar_2026-12-08.xlsx");
    expect(ordersFileName(null, "2026-12-08", "pdf")).toBe("zakazlar_2026-12-08.pdf");
  });
});

describe("courierExportNotice (§E5)", () => {
  it("kodsiz 404 — endpoint hali chiqmagan, xato emas", () => {
    expect(courierExportNotice(new ApiError("Topilmadi", 404, {}))).toEqual({
      tone: "info",
      message: "Excel serverda hali yoqilmagan",
    });
  });

  it("`no_orders` (213) — filtrga mos zakaz yo'q, xato emas", () => {
    const error = new ApiError("Filtrga mos zakaz yo'q", 404, { code: "no_orders" }, "no_orders");
    expect(courierExportNotice(error)).toEqual({ tone: "info", message: "Filtrga mos zakaz yo'q" });
  });

  it("`too_many_orders` (213) — serverning `detail` i", () => {
    const error = new ApiError("Zakaz juda ko'p — filtrni toraytiring", 400, { code: "too_many_orders" }, "too_many_orders");
    expect(courierExportNotice(error)).toEqual({ tone: "error", message: "Zakaz juda ko'p — filtrni toraytiring" });
  });

  it("`no_open_orders` — kuryerda yo'ldagi zakaz yo'q, xato emas", () => {
    const error = new ApiError("Kuryerda yo'ldagi zakaz yo'q", 404, { code: "no_open_orders" }, "no_open_orders");
    expect(courierExportNotice(error)).toEqual({ tone: "info", message: "Kuryerda yo'ldagi zakaz yo'q" });
  });

  it("boshqa kodli xato — serverning o'z matni", () => {
    const error = new ApiError("Bu kuryer sizniki emas", 403, { code: "out_of_scope" }, "out_of_scope");
    expect(courierExportNotice(error)).toEqual({ tone: "error", message: "Bu kuryer sizniki emas" });
  });

  it("noma'lum xato — umumiy matn", () => {
    expect(courierExportNotice("buzuq")).toEqual({ tone: "error", message: "Excel faylini yuklab bo'lmadi" });
  });
});

describe("downloadCourierOrdersExcel", () => {
  const blob = new Blob(["xlsx"]);

  it("213: ro'yxat so'rovining AYNAN o'sha parametrlari, faqat `page`/`page_size` siz", async () => {
    const list = vi.spyOn(api, "get").mockResolvedValue({ results: [], count: 0, next: null });
    const download = vi.spyOn(api, "download").mockResolvedValue({ blob, fileName: "zakazlar_2026-12-08.xlsx" });

    await fetchChiefOrders({ ...FILTERED_QUERY, page: 3 });
    await downloadCourierOrdersExcel(FILTERED_QUERY);

    const listParams = { ...(list.mock.calls[0]?.[1]?.searchParams ?? {}) };
    expect(listParams).toMatchObject({ page: 3, page_size: 50 });
    delete listParams.page;
    delete listParams.page_size;
    const fileParams = download.mock.calls[0]?.[1]?.searchParams;
    expect(fileParams).toEqual(listParams);
    // Server «filtr rejimi» `scope` bilan yoqiladi — «Yetkazilgan» = `scope=all&status=delivered`.
    expect(fileParams).toMatchObject({ scope: "all", status: "delivered", courier_id: 35, q: "936784111" });
  });

  it("kuryer tanlanmagan bo'lsa ham ishlaydi — `scope` bor, `courier_id` yo'q", async () => {
    const download = vi.spyOn(api, "download").mockResolvedValue({ blob, fileName: null });

    const name = await downloadCourierOrdersExcel({ scope: "all" });
    expect(download.mock.calls[0]?.[1]?.searchParams).toMatchObject({ scope: "all", courier_id: null });
    expect(name).toMatch(/^zakazlar_\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  it("serverning fayl nomi saqlanadi; bermasa — zaxira nom", async () => {
    vi.spyOn(api, "download").mockResolvedValueOnce({ blob, fileName: "Ali_Valiyev_yoldagi_2026-11-30.xlsx" });
    await expect(downloadCourierOrdersExcel(COURIER_QUERY)).resolves.toBe("Ali_Valiyev_yoldagi_2026-11-30.xlsx");
    expect(saveBlob).toHaveBeenCalledWith(blob, "Ali_Valiyev_yoldagi_2026-11-30.xlsx");

    vi.spyOn(api, "download").mockResolvedValueOnce({ blob, fileName: null });
    const name = await downloadCourierOrdersExcel(COURIER_QUERY);
    expect(name).toMatch(/^kuryer_17_\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(saveBlob).toHaveBeenCalledWith(blob, name);
  });

  it("kodsiz 404 o'zgarmay chiqadi — «hali yoqilmagan» deb taniladi", async () => {
    vi.spyOn(api, "download").mockRejectedValue(new ApiError("Topilmadi", 404, {}));

    const error = await downloadCourierOrdersExcel(COURIER_QUERY).catch((caught: unknown) => caught);
    expect(courierExportNotice(error).message).toBe("Excel serverda hali yoqilmagan");
    expect(saveBlob).not.toHaveBeenCalled();
  });

  it("yo'l zakaz detali (`orders/<id>/`) ostida emas — chiqmagan serverda «export» id bo'lib o'qilmasin", () => {
    expect(ENDPOINTS.chiefCourierOrdersExport.startsWith(ENDPOINTS.chiefOrders)).toBe(false);
  });
});

/** Egasi (2026-12-07): Telegram'ga — PDF (Chrome `.xlsx` ni ulashmaydi), yuklab olish — Excel. */
describe("TEST yo'ldagi zakazlar PDF i — Telegram'ga ulashish", () => {
  it("TEST server PDF bersa — nomi va turi ulashishga yaraydi", () => {
    const fromType = asCourierOrdersPdf(new Blob(["%PDF"], { type: "application/pdf" }), null, "kuryer_17_2026-12-07.pdf");
    expect(fromType?.name).toBe("kuryer_17_2026-12-07.pdf");
    expect(fromType?.type).toBe("application/pdf");

    // Tur `octet-stream`, lekin nom `.pdf` — server nomi saqlanadi, tur PDF qilib qo'yiladi.
    const fromName = asCourierOrdersPdf(new Blob(["%PDF"], { type: "application/octet-stream" }), "Muhiddin_aka_yoldagi.pdf", "x.pdf");
    expect(fromName?.name).toBe("Muhiddin_aka_yoldagi.pdf");
    expect(fromName?.type).toBe("application/pdf");
  });

  it("TEST eski server `format=pdf` ni bilmay Excel qaytarsa — PDF yo'q", () => {
    const xlsx = new Blob(["xlsx"], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    expect(asCourierOrdersPdf(xlsx, "Muhiddin_aka_yoldagi.xlsx", "x.pdf")).toBeNull();
  });

  it("TEST `format=pdf` Excel'dagi filtr bilan yuboriladi; Excel kelsa — «PDF serverda hali yoqilmagan»", async () => {
    const download = vi
      .spyOn(api, "download")
      .mockResolvedValue({ blob: new Blob(["xlsx"], { type: "application/vnd.ms-excel" }), fileName: "a.xlsx" });

    await downloadCourierOrdersExcel(FILTERED_QUERY).catch(() => undefined);
    const error = await fetchCourierOrdersPdf(FILTERED_QUERY).catch((caught: unknown) => caught);
    const excelParams = download.mock.calls[0]?.[1]?.searchParams;
    expect(download).toHaveBeenLastCalledWith(
      ENDPOINTS.chiefCourierOrdersExport,
      expect.objectContaining({ searchParams: { ...excelParams, format: "pdf" } }),
    );
    expect(courierExportNotice(error, "pdf")).toEqual({ tone: "info", message: "PDF serverda hali yoqilmagan" });
  });

  it("TEST server nom bermasa — zaxira nom `.pdf` bilan", async () => {
    vi.spyOn(api, "download").mockResolvedValue({ blob: new Blob(["%PDF"], { type: "application/pdf" }), fileName: null });
    const file = await fetchCourierOrdersPdf(COURIER_QUERY);
    expect(file.name).toMatch(/^kuryer_17_\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it("TEST PDF xatolari — o'z matni", () => {
    expect(courierExportNotice(new ApiError("Topilmadi", 404, {}), "pdf").message).toBe("PDF serverda hali yoqilmagan");
    expect(courierExportNotice("buzuq", "pdf")).toEqual({ tone: "error", message: "PDF faylini tayyorlab bo'lmadi" });
  });
});
