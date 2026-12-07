import { afterEach, describe, expect, it, vi } from "vitest";

import { shareFile } from "./share-file";

const pdf = new File(["%PDF"], "kuryer_17.pdf", { type: "application/pdf" });

function stubNavigator(share: () => Promise<void>, canShare = true) {
  vi.stubGlobal("navigator", { share: vi.fn(share), canShare: vi.fn(() => canShare) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Egasi (2026-12-07): yo'ldagi zakazlar PDF i «Ulashish» oynasi orqali Telegram'ga. */
describe("shareFile", () => {
  it("TEST ulashildi — `shared`, faqat fayl yuboriladi", async () => {
    stubNavigator(() => Promise.resolve());
    await expect(shareFile(pdf)).resolves.toBe("shared");
    expect(navigator.share).toHaveBeenCalledWith({ files: [pdf] });
  });

  it("TEST oyna yopildi — `cancelled`, xato emas", async () => {
    stubNavigator(() => Promise.reject(new DOMException("x", "AbortError")));
    await expect(shareFile(pdf)).resolves.toBe("cancelled");
  });

  it("TEST bosish eskirdi (`NotAllowedError`) — yana bosish kerak", async () => {
    stubNavigator(() => Promise.reject(new DOMException("x", "NotAllowedError")));
    await expect(shareFile(pdf)).resolves.toBe("needs-gesture");
  });

  it("TEST brauzer faylni ulasha olmaydi yoki Web Share yo'q — `unsupported`", async () => {
    stubNavigator(() => Promise.resolve(), false);
    await expect(shareFile(pdf)).resolves.toBe("unsupported");
    expect(navigator.share).not.toHaveBeenCalled();

    vi.stubGlobal("navigator", {});
    await expect(shareFile(pdf)).resolves.toBe("unsupported");
  });

  it("TEST boshqa xato — yuqoriga chiqadi", async () => {
    stubNavigator(() => Promise.reject(new TypeError("buzuq")));
    await expect(shareFile(pdf)).rejects.toThrow("buzuq");
  });
});
