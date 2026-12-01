"use client";

import { useEffect } from "react";

import { isSidebarToggleShortcut } from "@/lib/sidebar-shortcut";
import { useUiStore } from "@/stores/ui-store";

/**
 * Ctrl+B / ⌘B — yon menyuni yig'ish/ochish. Matn yozayotganda ham ishlaydi
 * (logist saytidagi kabi); brauzerning o'z amali (Firefox xatcho'plar paneli)
 * bekor qilinadi.
 */
export function useSidebarShortcut(): void {
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSidebarToggleShortcut(event)) return;
      event.preventDefault();
      toggleSidebar();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleSidebar]);
}
