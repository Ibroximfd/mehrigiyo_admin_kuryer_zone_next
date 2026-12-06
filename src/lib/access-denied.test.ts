import { describe, expect, it } from "vitest";

import { accessDeniedMessage } from "./api-client";

const DENIED = "Bu amal uchun dopusk yo'q — uni rahbaringiz beradi";

/** Javob 192 §1.3: `forbidden` va `permission_denied` — ikkalasi «dopusk yo'q». */
describe("403 dopusk matni", () => {
  it("`permission_denied`: kalit satr yoki ro'yxat — nomi bilan", () => {
    expect(accessDeniedMessage({ code: "permission_denied", fields: { permission: "view.analytics" } })).toBe(
      "«Analitika» dopuski yo'q — uni rahbaringiz beradi",
    );
    expect(
      accessDeniedMessage({ code: "permission_denied", fields: { permission: ["orders.import_filial", "cash.handover_filial", "orders.import_filial"] } }),
    ).toBe("«Filial zakazlarini fayldan yuklash», «Filialga pul topshirish» dopuski yo'q — uni rahbaringiz beradi");
    expect(accessDeniedMessage({ code: "permission_denied", fields: { permission: ["new.key"] } })).toBe(
      "«new.key» dopuski yo'q — uni rahbaringiz beradi",
    );
  });

  it("kalitsiz — serverning `detail` matni, u ham bo'lmasa umumiy matn", () => {
    expect(accessDeniedMessage({ code: "permission_denied", detail: "view.analytics dopuski kerak" })).toBe("view.analytics dopuski kerak");
    expect(accessDeniedMessage({ code: "forbidden", detail: "Faqat bosh kuryer uchun" })).toBe("Faqat bosh kuryer uchun");
    expect(accessDeniedMessage({ code: "forbidden" })).toBe(DENIED);
    expect(accessDeniedMessage({ code: "permission_denied" })).toBe(DENIED);
  });

  it("boshqa kod yoki HTML — `null` (oddiy matn olinadi)", () => {
    expect(accessDeniedMessage({ code: "role_forbidden", detail: "x" })).toBeNull();
    expect(accessDeniedMessage("<html>")).toBeNull();
    expect(accessDeniedMessage(null)).toBeNull();
  });
});
