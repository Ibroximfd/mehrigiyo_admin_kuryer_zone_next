import { describe, expect, it } from "vitest";

import { isSidebarToggleShortcut, type ShortcutKeyEvent } from "./sidebar-shortcut";

function press(overrides: Partial<ShortcutKeyEvent>): ShortcutKeyEvent {
  return {
    key: "b",
    code: "KeyB",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    ...overrides,
  };
}

describe("isSidebarToggleShortcut", () => {
  it("Ctrl+B va ⌘B", () => {
    expect(isSidebarToggleShortcut(press({ ctrlKey: true }))).toBe(true);
    expect(isSidebarToggleShortcut(press({ metaKey: true }))).toBe(true);
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, key: "B" }))).toBe(true);
  });

  it("modifikatorsiz yoki boshqa harf — yo'q", () => {
    expect(isSidebarToggleShortcut(press({}))).toBe(false);
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, key: "k", code: "KeyK" }))).toBe(false);
  });

  it("qo'shimcha modifikator bilan — boshqa buyruq", () => {
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, altKey: true }))).toBe(false);
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, metaKey: true }))).toBe(false);
  });

  it("bosib turilgan tugma takrorlanmaydi", () => {
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, repeat: true }))).toBe(false);
  });

  it("rus tartibida jismoniy B tugmasi ishlaydi", () => {
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, key: "и", code: "KeyB" }))).toBe(true);
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, key: "и", code: "KeyN" }))).toBe(false);
  });

  it("lotin tartibida harfning o'zi hal qiladi (Dvorak)", () => {
    // Dvorak: «b» harfi QWERTY'ning N o'rnida, B o'rnida esa «x».
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, key: "b", code: "KeyN" }))).toBe(true);
    expect(isSidebarToggleShortcut(press({ ctrlKey: true, key: "x", code: "KeyB" }))).toBe(false);
  });
});
