"use client";

import { cn } from "@/lib/utils";

/** Bir nechta ko'rinishdan bittasi — davr tugmalari bilan bir xil ko'rinish. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  /** Guruh nomi — ekran o'quvchisi uchun. */
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("bg-surface-3 inline-flex max-w-full gap-0.5 overflow-x-auto rounded-lg p-0.5", className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "h-8 rounded-md px-2 text-dense font-semibold whitespace-nowrap transition-colors sm:px-3",
            value === option.value ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
