import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import { fetchTrackedCatalog } from "./api";
import { mapTrackedProduct, trackedProductsOf } from "./types";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("nazoratdagi mahsulotlar katalogi (egasi, 2026-12-04)", () => {
  it("faqat `stock_tracking: true` — server filtri ishonchsiz (hujjat 170); id siz va takror tashlanadi; yagona tartib", () => {
    const products = trackedProductsOf([
      { id: 66, name: "Ajva", stock_tracking: false, order: 1 },
      { id: 7, name: "Rayhon", stock_tracking: true, order: 3 },
      { id: 6, name: "Tea", name_uz: "Doctor Ali Tea", stock_tracking: true, order: 2 },
      { id: 7, name: "Rayhon takror", stock_tracking: true, order: 0 },
      { name: "Idsiz", stock_tracking: true },
      { id: 9, name: "Bals", stock_tracking: true },
    ]);
    expect(products.map((product) => [product.id, product.name])).toEqual([
      [6, "Doctor Ali Tea"],
      [7, "Rayhon"],
      [9, "Bals"],
    ]);
  });

  it("sahifali javob (`results`) ham o'qiladi", () => {
    expect(trackedProductsOf({ count: 1, next: null, results: [{ id: 5, name: "Asal", stock_tracking: true }] }).map((product) => product.id)).toEqual([5]);
    expect(trackedProductsOf(null)).toEqual([]);
  });

  it("birlik faktlari sklad havolasidek (`ItemRef`): karobkadagi dona mahsuloti", () => {
    expect(
      mapTrackedProduct({ id: 34, name: "Kremi", name_uz: "Doctor Ali Kremi", unit_label: "karobka", stock_unit: "box", count_unit: "piece", pieces_per_box: 3, order: 4 }),
    ).toEqual({
      id: 34,
      name: "Doctor Ali Kremi",
      image: null,
      unitLabel: "karobka",
      countsInDona: true,
      stockFactor: 3,
      stockUnit: "box",
      piecesPerBox: 3,
      order: 4,
    });
  });

  it("`tracking=on`, `pagination=false` bilan so'raladi", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue([{ id: 5, name: "Asal", stock_tracking: true }]);
    const catalog = await fetchTrackedCatalog();
    expect(catalog.available && catalog.products.map((product) => product.id)).toEqual([5]);
    expect(get).toHaveBeenCalledWith(ENDPOINTS.skladItems, expect.objectContaining({ searchParams: { tracking: "on", pagination: "false" } }));
  });

  it("`403` (bosh kuryerga yopiq, prod 2026-12-04) va `404` — xato emas: `available: false`; boshqa xato — xato", async () => {
    vi.spyOn(api, "get").mockRejectedValueOnce(new ApiError("Ruxsat yo'q", 403, {}));
    await expect(fetchTrackedCatalog()).resolves.toEqual({ available: false });
    vi.spyOn(api, "get").mockRejectedValueOnce(new ApiError("Topilmadi", 404, {}));
    await expect(fetchTrackedCatalog()).resolves.toEqual({ available: false });
    vi.spyOn(api, "get").mockRejectedValueOnce(new ApiError("Server xatosi", 500, {}));
    await expect(fetchTrackedCatalog()).rejects.toBeInstanceOf(ApiError);
  });
});
