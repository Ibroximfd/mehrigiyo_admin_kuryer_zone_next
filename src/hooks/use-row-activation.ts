"use client";

import { useRef } from "react";

import { activationKey, isInsideInteractive } from "@/lib/row-activation";

type Handlers<T extends HTMLElement> = {
  tabIndex: number;
  onPointerDown: (event: React.PointerEvent<T>) => void;
  onMouseDown: (event: React.MouseEvent<T>) => void;
  onClick: (event: React.MouseEvent<T>) => void;
  onDoubleClick: (event: React.MouseEvent<T>) => void;
  onKeyDown: (event: React.KeyboardEvent<T>) => void;
};

/**
 * Qator/karta hodisalari — qoida `lib/row-activation.ts` da. Telefonda
 * (barmoq) bitta tegish ochadi: ikki marta tegish hamma brauzerda
 * `dblclick` bermaydi, belgilashga esa ehtiyoj yo'q.
 */
export function useRowActivation<T extends HTMLElement>({
  onSelect,
  onOpen,
}: {
  onSelect: () => void;
  onOpen: () => void;
}): Handlers<T> {
  const pointer = useRef("mouse");
  return {
    tabIndex: 0,
    onPointerDown: (event) => {
      pointer.current = event.pointerType;
    },
    onMouseDown: (event) => {
      // Ikki bosish so'zni belgilab qo'ymasin (raqam va tugmalardan tashqari).
      if (event.detail > 1 && !isInsideInteractive(event.target, event.currentTarget)) event.preventDefault();
    },
    onClick: (event) => {
      if (isInsideInteractive(event.target, event.currentTarget)) return;
      if (pointer.current === "touch") onOpen();
      else onSelect();
    },
    onDoubleClick: (event) => {
      if (pointer.current === "touch" || isInsideInteractive(event.target, event.currentTarget)) return;
      window.getSelection()?.removeAllRanges();
      onOpen();
    },
    onKeyDown: (event) => {
      if (event.target !== event.currentTarget) return;
      const action = activationKey(event.key);
      if (!action) return;
      event.preventDefault();
      if (action === "open") onOpen();
      else onSelect();
    },
  };
}
