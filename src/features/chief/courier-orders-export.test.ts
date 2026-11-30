import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";
import { saveBlob } from "@/lib/save-file";

import { downloadCourierOrdersExcel } from "./api";
import { courierExportNotice, courierOrdersFileName } from "./courier-orders-export";

vi.mock("@/lib/save-file", () => ({ saveBlob: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.mocked(saveBlob).mockClear();
});

describe("courierOrdersFileName (hujjat 149 §E4)", () => {
  it("server nom bermasa — kuryer id si va kun", () => {
    expect(courierOrdersFileName(17, "2026-11-30")).toBe("kuryer_17_2026-11-30.xlsx");
  });
});

describe("courierExportNotice (§E5)", () => {
  it("kodsiz 404 — endpoint hali chiqmagan, xato emas", () => {
    expect(courierExportNotice(new ApiError("Topilmadi", 404, {}))).toEqual({
      tone: "info",
      message: "Excel serverda hali yoqilmagan",
    });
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

  it("faqat `courier_id` yuboradi va serverning fayl nomini saqlaydi", async () => {
    const download = vi.spyOn(api, "download").mockResolvedValue({ blob, fileName: "Ali_Valiyev_yoldagi_2026-11-30.xlsx" });

    await expect(downloadCourierOrdersExcel(17)).resolves.toBe("Ali_Valiyev_yoldagi_2026-11-30.xlsx");
    expect(download).toHaveBeenCalledWith(
      ENDPOINTS.chiefCourierOrdersExport,
      expect.objectContaining({ searchParams: { courier_id: 17 } }),
    );
    expect(saveBlob).toHaveBeenCalledWith(blob, "Ali_Valiyev_yoldagi_2026-11-30.xlsx");
  });

  it("server nom bermasa — zaxira nom", async () => {
    vi.spyOn(api, "download").mockResolvedValue({ blob, fileName: null });

    const name = await downloadCourierOrdersExcel(17);
    expect(name).toMatch(/^kuryer_17_\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(saveBlob).toHaveBeenCalledWith(blob, name);
  });

  it("kodsiz 404 o'zgarmay chiqadi — «hali yoqilmagan» deb taniladi", async () => {
    vi.spyOn(api, "download").mockRejectedValue(new ApiError("Topilmadi", 404, {}));

    const error = await downloadCourierOrdersExcel(17).catch((caught: unknown) => caught);
    expect(courierExportNotice(error).message).toBe("Excel serverda hali yoqilmagan");
    expect(saveBlob).not.toHaveBeenCalled();
  });

  it("yo'l zakaz detali (`orders/<id>/`) ostida emas — chiqmagan serverda «export» id bo'lib o'qilmasin", () => {
    expect(ENDPOINTS.chiefCourierOrdersExport.startsWith(ENDPOINTS.chiefOrders)).toBe(false);
  });
});
