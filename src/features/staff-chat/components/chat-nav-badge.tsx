"use client";

import { cn } from "@/lib/utils";

import { useStaffUnread } from "../use-staff-unread";

/**
 * Menyudagi «Chat» yonida o'qilmagan xabarlar (185 §3.11) — ovozi o'chirilmagan
 * lichkalar. Son serverniki; chat yo'q serverda belgi chizilmaydi.
 * `rail` — yon panel; `bar` — telefonning pastki paneli.
 */
export function ChatNavBadge({ surface, className }: { surface: "rail" | "bar"; className?: string }) {
  const { data: unread } = useStaffUnread();
  if (!unread) return null;
  return (
    <span
      aria-label={`O'qilmagan xabarlar: ${unread}`}
      className={cn(
        "tabular inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-fine font-bold",
        surface === "rail" ? "bg-rail-accent text-rail" : "bg-brand text-brand-ink",
        className,
      )}
    >
      {unread > 99 ? "99+" : unread}
    </span>
  );
}
