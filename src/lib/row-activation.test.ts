import { describe, expect, it } from "vitest";

import { ACTIVATION_IGNORE, activationKey, isInsideInteractive } from "./row-activation";

/** Soxta DOM tuguni: `matches` — teg yoki atribut bo'yicha oddiy tekshiruv. */
type FakeNode = { tag: string; attrs: Record<string, string>; parentElement: FakeNode | null; matches: (selector: string) => boolean };

function node(tag: string, attrs: Record<string, string> = {}, parent: FakeNode | null = null): FakeNode {
  const self: FakeNode = {
    tag,
    attrs,
    parentElement: parent,
    matches: (selector) =>
      selector.split(",").some((part) => {
        if (part === tag) return true;
        const attr = /^\[([a-z-]+)(?:='([^']*)')?\]$/.exec(part);
        if (!attr) return false;
        const [, name, value] = attr;
        return name! in attrs && (value === undefined || attrs[name!] === value);
      }),
  };
  return self;
}

describe("qator faollashtirish qoidasi", () => {
  const card = node("article", { role: "button" });

  it("oddiy matn — qator ishlaydi; qatorning o'z role=button i hisoblanmaydi", () => {
    const region = node("span", {}, card);
    expect(isInsideInteractive(region as unknown as EventTarget, card)).toBe(false);
    expect(isInsideInteractive(card as unknown as EventTarget, card)).toBe(false);
  });

  it("tugma, katakcha, telefon raqami — o'z ishi; qator faollashmaydi", () => {
    const button = node("button", {}, card);
    const label = node("span", {}, button);
    const checkbox = node("span", { role: "checkbox" }, card);
    const phoneWrap = node("span", { "data-no-activate": "" }, card);
    const phone = node("b", {}, phoneWrap);
    expect(isInsideInteractive(label as unknown as EventTarget, card)).toBe(true);
    expect(isInsideInteractive(checkbox as unknown as EventTarget, card)).toBe(true);
    expect(isInsideInteractive(phone as unknown as EventTarget, card)).toBe(true);
    expect(isInsideInteractive(null, card)).toBe(false);
    expect(ACTIVATION_IGNORE).toContain("[data-no-activate]");
  });

  it("Enter — ochish, Probel — belgilash", () => {
    expect(activationKey("Enter")).toBe("open");
    expect(activationKey(" ")).toBe("select");
    expect(activationKey("a")).toBeNull();
  });
});
