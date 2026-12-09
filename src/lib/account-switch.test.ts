import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { crossTabAction, landingPath, readSessionOwner, rememberSessionOwner } from "./account-switch";

const PAGE = "/orders?chief=76&period=today";

describe("kirgandan keyin qayerga (hujjat 229)", () => {
  it("boshqa xodimning qolgan sahifasi va filtri — bosh sahifa", () => {
    expect(landingPath({ from: PAGE, userId: "252", owner: "41" })).toBe("/");
  });

  it("o'zi chiqib qayta kirgan (egasi yo'q) — bosh sahifa", () => {
    expect(landingPath({ from: PAGE, userId: "41", owner: null })).toBe("/");
  });

  it("sessiyasi uzilgan o'sha xodim — qolgan sahifasiga filtri bilan qaytadi", () => {
    expect(landingPath({ from: PAGE, userId: "41", owner: "41" })).toBe(PAGE);
  });

  it("tashqi manzil va manzilsiz kirish — bosh sahifa", () => {
    for (const from of ["//evil.example/orders", "https://evil.example", "", null]) {
      expect(landingPath({ from, userId: "41", owner: "41" })).toBe("/");
    }
  });
});

describe("sessiya egasi xotirasi", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("yoziladi va `null` bilan o'chadi", () => {
    rememberSessionOwner("41");
    expect(readSessionOwner()).toBe("41");
    rememberSessionOwner(null);
    expect(readSessionOwner()).toBeNull();
  });
});

describe("boshqa oynadagi o'zgarish", () => {
  const signedIn = { status: "authenticated", userId: "41" };

  it("o'sha xodim (token yangilandi) — hech narsa", () => {
    expect(crossTabAction(signedIn, "41")).toBe("none");
  });

  it("u oynada chiqildi — bu oyna ham chiqadi", () => {
    expect(crossTabAction(signedIn, null)).toBe("sign-out");
  });

  it("u oynada boshqa akkauntga kirildi — bu oyna yangilanadi", () => {
    expect(crossTabAction(signedIn, "252")).toBe("reload");
  });

  it("bu oyna login sahifasida, u oynada kirildi — yangilanib o'sha akkauntni oladi", () => {
    expect(crossTabAction({ status: "unauthenticated", userId: null }, "252")).toBe("reload");
    expect(crossTabAction({ status: "unauthenticated", userId: null }, null)).toBe("none");
  });

  it("sessiya hali tekshirilmoqda — tegilmaydi", () => {
    expect(crossTabAction({ status: "checking", userId: null }, "252")).toBe("none");
  });
});
