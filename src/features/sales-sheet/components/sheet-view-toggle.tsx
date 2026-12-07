"use client";

import { cn } from "@/lib/utils";

import type { SheetView } from "../since-settlement";

const OPTIONS: ReadonlyArray<{ value: SheetView; label: string }> = [
  { value: "since", label: "«Oldim»dan beri" },
  { value: "day", label: "Faqat bugun" },
];

/**
 * Bugungi jadval ko'rinishi (hujjat 215 §5): sukut — har kuryerning oxirgi
 * «Oldim»idan beri yig'indisi; «Faqat bugun» — avvalgi kunlik jadval. Davr
 * tugmalari bilan bir xil ko'rinish.
 */
export function SheetViewToggle({ value, onChange }: { value: SheetView; onChange: (next: SheetView) => void }) {
  return (
    <div role="group" aria-label="Ko'rinish" className="bg-surface-3 inline-flex gap-0.5 rounded-lg p-0.5">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-8 rounded-md px-3 text-dense font-semibold whitespace-nowrap transition-colors",
            value === option.value ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
