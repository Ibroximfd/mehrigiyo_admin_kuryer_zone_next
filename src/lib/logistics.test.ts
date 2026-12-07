import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api-client";

import { createAttemptKey } from "./attempt-key";
import { isoDayOrNull, mapChainStart, mapLogisticsList, mapLogisticsRef, mergeLogistics } from "./logistics";

describe("logistika shakllari (hujjat 206)", () => {
  it("`{id, name}` — id siz yoki noto'g'ri element `null`", () => {
    expect(mapLogisticsRef({ id: 2, name: " TEST Qo'qon 1 " })).toEqual({ id: 2, name: "TEST Qo'qon 1" });
    expect(mapLogisticsRef({ id: "8", name: "" })).toEqual({ id: 8, name: "#8" });
    expect(mapLogisticsRef({ name: "idsiz" })).toBeNull();
    expect(mapLogisticsRef({ id: 0, name: "TEST" })).toBeNull();
    expect(mapLogisticsRef(null)).toBeNull();
  });

  it("ro'yxat — server tartibida, takrorsiz; birlashtirish birinchi uchragan tartibda", () => {
    const list = mapLogisticsList([{ id: 2, name: "TEST A" }, { id: 1, name: "TEST B" }, { id: 2, name: "takror" }, "x"]);
    expect(list.map((item) => item.id)).toEqual([2, 1]);
    expect(mapLogisticsList("x")).toEqual([]);
    expect(mergeLogistics([{ id: 1, name: "B" }], [{ id: 2, name: "A" }, { id: 1, name: "B2" }]).map((item) => item.id)).toEqual([1, 2]);
  });

  it("zanjir boshi: `since` siz — `null`; izoh ixtiyoriy", () => {
    expect(mapChainStart({ since: "2026-12-07", note: "TEST eski qarz 0" })).toEqual({ since: "2026-12-07", note: "TEST eski qarz 0" });
    expect(mapChainStart({ since: "2026-12-07" })).toEqual({ since: "2026-12-07", note: null });
    expect(mapChainStart({ note: "kunsiz" })).toBeNull();
    expect(mapChainStart(null)).toBeNull();
    expect(isoDayOrNull("07.12.2026")).toBeNull();
  });
});

describe("«Oldim» `Idempotency-Key` — bitta urinish, bitta kalit", () => {
  const counter = () => {
    let next = 0;
    return () => `key-${++next}`;
  };

  it("xuddi shu tana qayta yuborilsa — o'sha kalit (tarmoq uzilishi, 5xx)", () => {
    const attempt = createAttemptKey(counter());
    const first = attempt.keyFor("500000|");
    attempt.settle(new ApiError("Server xatosi", 502, null));
    attempt.settle(new TypeError("Failed to fetch"));
    expect(attempt.keyFor("500000|")).toBe(first);
  });

  it("tana o'zgarsa yoki server aniq rad etsa (4xx) — yangi kalit", () => {
    const attempt = createAttemptKey(counter());
    const first = attempt.keyFor("500000|");
    const changed = attempt.keyFor("400000|");
    expect(changed).not.toBe(first);
    attempt.settle(new ApiError("Noto'g'ri", 400, { code: "validation_error" }, "validation_error"));
    expect(attempt.keyFor("400000|")).not.toBe(changed);
  });
});
