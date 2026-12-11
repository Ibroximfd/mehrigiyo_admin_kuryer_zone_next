import { describe, expect, it } from "vitest";

import { orderFilterParams, searchTerm } from "./order-params";

describe("hujjat 236 §3.3: zakazlar qidiruvi 3 belgidan", () => {
  it("1–2 belgi va bo'sh joy — `q` yuborilmaydi; 3 va ko'p — chetdagi bo'sh joysiz", () => {
    expect(searchTerm(null)).toBeNull();
    expect(searchTerm(" 93 ")).toBeNull();
    expect(searchTerm("   ")).toBeNull();
    expect(searchTerm(" 936 ")).toBe("936");
    expect(orderFilterParams({ scope: "active", q: "ab" }).q).toBeNull();
    expect(orderFilterParams({ scope: "active", q: " 4567 " }).q).toBe("4567");
  });
});
