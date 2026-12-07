import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api-client";
import { ENDPOINTS } from "@/lib/api-constants";

import { fetchImportFilials } from "./api";
import { importFailure, importErrorText } from "./failure";
import { importFilialsFromCenters, logisticsHint, mapImportFilials } from "./filials";

afterEach(() => {
  vi.restoreAllMocks();
});

/** Hujjat 206 §3 dagi namuna shakli — test nomlari bilan. */
const FILIALS_JSON = {
  results: [
    { id: 2, name: "TEST Qo'qon 1", code: "Q1", is_main: true, logistics: { id: 2, name: "TEST Qo'qon 1" }, own_logistics: true },
    { id: 3, name: "TEST Qo'qon 2", code: "Q2", is_main: false, logistics: { id: 2, name: "TEST Qo'qon 1" }, own_logistics: false },
    { id: 8, name: "TEST Alato", code: "QA", is_main: false, logistics: { id: 8, name: "TEST Alato" }, own_logistics: true },
    { id: 3, name: "takror" },
    { name: "idsiz" },
  ],
};

describe("hujjat 206 §3: yuklash filiallari", () => {
  it("`results[]` — server tartibida, takror va id siz tashlanadi; logistika o'qiladi", () => {
    const filials = mapImportFilials(FILIALS_JSON);
    expect(filials.map((filial) => filial.id)).toEqual([2, 3, 8]);
    expect(filials[1]).toEqual({
      id: 3,
      name: "TEST Qo'qon 2",
      code: "Q2",
      isMain: false,
      logistics: { id: 2, name: "TEST Qo'qon 1" },
      ownLogistics: false,
    });
  });

  it("tanlagich izohi — «Logistika: …»; logistika noma'lum — izohsiz", () => {
    const [, center] = mapImportFilials(FILIALS_JSON);
    expect(logisticsHint(center)).toBe("Logistika: TEST Qo'qon 1");
    expect(logisticsHint(null)).toBeUndefined();
    expect(logisticsHint({ logistics: null })).toBeUndefined();
  });

  it("eski manba (`sales-centers/`) — logistikasiz", () => {
    expect(importFilialsFromCenters([{ id: 2, name: "TEST Qo'qon 1", code: "Q1", isHub: true }])).toEqual([
      { id: 2, name: "TEST Qo'qon 1", code: "Q1", isMain: true, logistics: null, ownLogistics: null },
    ]);
  });

  it("yo'l bor — ro'yxat; eski server (kodsiz 404) — `null` (avvalgi manbaga qaytiladi); boshqa xato — o'tkaziladi", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce(FILIALS_JSON);
    expect((await fetchImportFilials())?.map((filial) => filial.id)).toEqual([2, 3, 8]);
    expect(get).toHaveBeenCalledWith(ENDPOINTS.chiefImportFilials, expect.anything());

    get.mockRejectedValueOnce(new ApiError("Topilmadi", 404, {}));
    expect(await fetchImportFilials()).toBeNull();

    get.mockRejectedValueOnce(new ApiError("Ruxsat yo'q", 403, { code: "permission_denied" }, "permission_denied"));
    await expect(fetchImportFilials()).rejects.toBeInstanceOf(ApiError);
  });

  it("`409 logistics_without_logist` — odam tilida", () => {
    const error = new ApiError("x", 409, { code: "logistics_without_logist" }, "logistics_without_logist");
    expect(importErrorText(error, "x")).toContain("faol logist yo'q");
    expect(importFailure(error, ["filial_id"] as const, "x")).toMatchObject({ code: "logistics_without_logist", fields: {} });
  });
});
