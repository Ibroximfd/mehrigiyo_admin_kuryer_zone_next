"use client";

import { cn } from "@/lib/utils";

import { useTransferPendingCount } from "../use-courier-transfers";

/**
 * Menyudagi «Kuryer almashish» yonida logist tasdig'ini kutayotgan so'rovlar
 * soni (`pending_count`, 203 §7.1) — faqat serverdan. `rail` — yon panel;
 * `bar` — telefonning pastki paneli.
 */
export function TransferNavBadge({ surface, className }: { surface: "rail" | "bar"; className?: string }) {
  const { data } = useTransferPendingCount();
  const pending = data ?? 0;
  if (pending <= 0) return null;
  return (
    <span
      aria-label={`Kutilayotgan so'rovlar: ${pending}`}
      className={cn(
        "tabular inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-fine font-bold",
        surface === "rail" ? "bg-rail-accent text-rail" : "bg-warn text-surface",
        className,
      )}
    >
      {pending > 99 ? "99+" : pending}
    </span>
  );
}
