import { describe, expect, it } from "vitest";

import { translateText } from "./translate";

describe("«{n} kuryer» faqat songa", () => {
  it("son bilan — rus ko'plik shakli", () => {
    expect(translateText("3 kuryer", "ru")).toBe("3 курьера");
    expect(translateText("12 kuryersiz", "ru")).toBe("без курьера: 12");
  });

  it("nom bilan tugagan matn buzilmaydi", () => {
    expect(translateText("Mehrigiyo Bosh kuryer", "ru")).not.toContain("курьеров:");
    const toast = translateText("ORD-20261206044852-DE7897B1 · FLUTTER Kuryer", "ru");
    expect(toast).toContain("DE7897B1");
    expect(toast).not.toContain("курьеров:");
  });
});

describe("shadcn ichidagi yashirin «Close»", () => {
  it("kirillda «Ёпиш» (harfma-harf «Слосе» emas), rus tilida «Закрыть»", () => {
    expect(translateText("Close", "uz-cyrl")).toBe("Ёпиш");
    expect(translateText("Close", "ru")).toBe("Закрыть");
    expect(translateText("Close", "uz-latn")).toBe("Close");
  });

  it("boshqa matnlarga ta'sir qilmaydi", () => {
    expect(translateText("Yopish", "uz-cyrl")).toBe("Ёпиш");
    expect(translateText("Closed", "uz-cyrl")).not.toBe("Ёпиш");
  });
});
