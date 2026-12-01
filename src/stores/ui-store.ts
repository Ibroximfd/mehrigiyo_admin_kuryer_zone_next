import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

export type PerfTier = "low" | "medium" | "high";

/**
 * Interfeys sozlamalari — brauzerda saqlanadi: bosh kuryer yon menyuni yig'ib
 * qo'ysa, ertasi kuni ham shundayligicha ochiladi (logist saytidagi kabi).
 *
 * Gidratsiya sinxron: panel faqat sessiya tiklangach chiziladi (`RequireAuth`),
 * ya'ni yon menyu server HTML'ida yo'q va saqlangan holat birinchi chizishdayoq
 * tayyor — menyu ochilib-yopilib lipillamaydi.
 */
type UiState = {
  /** Yon menyu ikonkagacha yig'ilganmi (kompyuter kengligida). */
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
};

export const UI_STORAGE_KEY = "mehrigiyo-chief-ui";

/**
 * `localStorage` yopiq bo'lishi mumkin (maxfiy oyna, bloklangan sayt ma'lumoti,
 * to'lgan kvota; serverda u umuman yo'q). O'qish/yozish yiqilsa xato emas —
 * holat shu sessiya xotirasida ishlayveradi, faqat keyingi safar tiklanmaydi.
 */
const guardedLocalStorage: StateStorage = {
  getItem(key) {
    try {
      return globalThis.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      globalThis.localStorage.setItem(key, value);
    } catch {
      // Saqlanmadi — yuqoridagi izoh: sessiya ichida holat o'zgaraveradi.
    }
  },
  removeItem(key) {
    try {
      globalThis.localStorage.removeItem(key);
    } catch {
      // Yuqoridagi kabi.
    }
  },
};

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
    }),
    {
      name: UI_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => guardedLocalStorage),
      partialize: (state) => ({ sidebarCollapsed: state.sidebarCollapsed }),
      // Buzuq yoki begona qiymat sukutga (ochiq menyu) tushadi.
      merge: (persisted, current) => {
        const stored = (persisted as { sidebarCollapsed?: unknown } | undefined)?.sidebarCollapsed;
        return { ...current, sidebarCollapsed: typeof stored === "boolean" ? stored : current.sidebarCollapsed };
      },
    },
  ),
);
