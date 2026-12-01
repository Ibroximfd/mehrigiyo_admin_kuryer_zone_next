import { beforeEach, describe, expect, it, vi } from "vitest";

/** Node muhitida `localStorage` yo'q — xotiradagi o'rinbosar. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

/** Har safar yangi modul — sahifa qayta ochilgandek, holat saqlangan joydan o'qiladi. */
async function freshStore() {
  vi.resetModules();
  return import("./ui-store");
}

describe("ui-store — yon menyu holati", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
  });

  it("sukut — menyu ochiq", async () => {
    const { useUiStore } = await freshStore();
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
  });

  it("yig'ilgani saqlanadi va qayta ochilganda tiklanadi", async () => {
    const first = await freshStore();
    first.useUiStore.getState().toggleSidebar();
    expect(first.useUiStore.getState().sidebarCollapsed).toBe(true);

    const raw = localStorage.getItem(first.UI_STORAGE_KEY);
    expect(raw && JSON.parse(raw).state).toEqual({ sidebarCollapsed: true });

    const second = await freshStore();
    expect(second.useUiStore.getState().sidebarCollapsed).toBe(true);

    second.useUiStore.getState().toggleSidebar();
    const third = await freshStore();
    expect(third.useUiStore.getState().sidebarCollapsed).toBe(false);
  });

  it("buzuq saqlangan qiymat sukutga tushadi", async () => {
    const { UI_STORAGE_KEY } = await freshStore();

    localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ state: { sidebarCollapsed: "yes" }, version: 1 }));
    expect((await freshStore()).useUiStore.getState().sidebarCollapsed).toBe(false);

    localStorage.setItem(UI_STORAGE_KEY, "{buzuq json");
    expect((await freshStore()).useUiStore.getState().sidebarCollapsed).toBe(false);
  });

  it("localStorage yopiq bo'lsa ham ishlaydi", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    const { useUiStore } = await freshStore();
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
  });

  it("localStorage umuman yo'q bo'lsa ham ishlaydi (server)", async () => {
    vi.stubGlobal("localStorage", undefined);
    const { useUiStore } = await freshStore();
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
  });
});
