"use client";

import { animate } from "motion/react";
import { useLayoutEffect, useRef } from "react";

import { groupThousands } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Sanoq davomiyligi: ko'z ilg'aydi, lekin sonni kutib qolmaydi. */
const ROLL_SECONDS = 0.7;
const ROLL_EASE = [0.22, 1, 0.36, 1] as const;

function motionOff(): boolean {
  return (
    document.documentElement.getAttribute("data-perf") === "low" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Yetakchi son: ochilganda va davr almashganda eski qiymatdan yangisiga sanab
 * o'tadi. Matnda doim tayyor son turadi (React chizgan) — animatsiya faqat
 * ustidan yuradi, oxirida aynan server soni qoladi.
 */
export function RollingNumber({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const finish = () => {
      shown.current = value;
      node.textContent = groupThousands(value);
    };
    if (shown.current === value || motionOff()) return finish();
    // Birinchi kadrda tayyor son ko'rinib qolmasin — sanoq joyidan boshlanadi.
    node.textContent = groupThousands(Math.round(shown.current));
    const roll = animate(shown.current, value, {
      duration: ROLL_SECONDS,
      ease: ROLL_EASE,
      onUpdate: (current) => {
        shown.current = current;
        node.textContent = groupThousands(Math.round(current));
      },
      onComplete: finish,
    });
    return () => roll.stop();
  }, [value]);

  return (
    <span ref={ref} data-no-translit className={cn("tabular whitespace-nowrap", className)}>
      {groupThousands(value)}
    </span>
  );
}
