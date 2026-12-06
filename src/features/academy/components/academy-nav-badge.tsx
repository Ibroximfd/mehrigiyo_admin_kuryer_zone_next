"use client";

import { cn } from "@/lib/utils";

import { useAcademyHome } from "../use-academy";

/**
 * Menyudagi «Qo'llanma» yonida yangi darslar soni (`unseen_count`, javob 194).
 * Son serverniki; bo'lim ochilganda `seen/` uni nolga tushiradi.
 * `rail` — yon panel; `bar` — telefonning pastki paneli.
 */
export function AcademyNavBadge({ surface, className }: { surface: "rail" | "bar"; className?: string }) {
  const { data } = useAcademyHome();
  const unseen = data?.unseenCount ?? 0;
  if (unseen <= 0) return null;
  return (
    <span
      aria-label={`Yangi darslar: ${unseen}`}
      className={cn(
        "tabular inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-fine font-bold",
        surface === "rail" ? "bg-rail-accent text-rail" : "bg-brand text-brand-ink",
        className,
      )}
    >
      {unseen > 99 ? "99+" : unseen}
    </span>
  );
}
