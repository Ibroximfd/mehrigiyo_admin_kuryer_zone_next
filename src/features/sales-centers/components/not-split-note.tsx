import { Info } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Filial filtri tanlanganda jadval izohi (136-javob §4): server yolg'on son
 * ko'rsatmaslik uchun ba'zi ustunlarni umumiy qoldiradi — ekran buni ochiq
 * aytadi, nima bo'linadi va nima bo'linmaydi.
 */
export function NotSplitNote({
  split,
  common,
  children,
  className,
}: {
  split: string;
  common: string;
  /** Qo'shimcha qator (masalan, yashirilgan kuryerlar soni). */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <p role="note" className={cn("bg-subtle text-ink-muted flex items-start gap-2 rounded-2xl px-4 py-3 text-dense", className)}>
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        <span className="text-ink font-semibold">Filial bo&apos;yicha: </span>
        {split}
        <span className="block">
          <span className="text-ink font-semibold">Umumiy (filialga bo&apos;linmaydi): </span>
          {common}
        </span>
        {children}
      </span>
    </p>
  );
}
